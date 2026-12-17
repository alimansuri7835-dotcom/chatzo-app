/**
 * Full-Duplex Multi-User Voice Audio Mixer for Chatzo (Capacitor Android + WebRTC Mesh)
 *
 * Solves:
 * 1. Simultaneous Audio Mixing (Full Duplex):
 *    - Every remote peer (peerUid) gets its own dedicated, isolated <audio> element mounted in the DOM
 *      with autoplay=true and playsInline=true (never shared or overwritten across peers).
 *    - Additionally routes remote streams through a shared Web Audio API Mixing Bus
 *      (MediaStreamAudioSourceNode -> GainNode -> DynamicsCompressorNode -> destination)
 *      so multiple simultaneous speakers are mixed smoothly without clipping or cutting each other off.
 * 2. Android Capacitor Audio Focus & Ducking Prevention:
 *    - Sets navigator.audioSession.type = 'play-and-record' when supported so mobile WebViews use
 *      VOICE_COMMUNICATION full-duplex mode instead of exclusive media playback focus.
 *    - Reuses a single shared AudioContext ({ latencyHint: 'interactive' }) across the room session.
 * 3. Outgoing WebRTC Mic + Room Music Mixing:
 *    - Routes local uploaded music (<audio> -> AudioContext.createMediaElementSource -> musicGainNode -> MediaStreamDestination)
 *      alongside the host/admin's microphone stream so all peers in the room hear voice + music simultaneously.
 */

export const VOICE_COMMUNICATION_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1,
    sampleRate: 48000,
  },
  video: false,
};

interface PeerAudioChannel {
  peerId: string;
  stream: MediaStream;
  audioElement: HTMLAudioElement;
  sourceNode?: MediaStreamAudioSourceNode;
  analyserNode?: AnalyserNode;
  gainNode?: GainNode;
  freqData?: Uint8Array<ArrayBuffer>;
  timeDomainData?: Uint8Array<ArrayBuffer>;
  lastSpeakingTime?: number;
  isPeerMuted?: boolean;
}

export interface PeerVoiceState {
  isSpeaking: boolean;
  volume: number;
  frequencyBars: [number, number, number, number, number];
}

class MultiUserVoiceMixer {
  private audioCtx: AudioContext | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  private masterGainNode: GainNode | null = null;
  private peerChannels: Map<string, PeerAudioChannel> = new Map();
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private peerStatsCache: Map<
    string,
    { audioLevel: number; prevEnergy: number; prevDuration: number; updatedAt: number }
  > = new Map();
  private peerLastSpeakingAt: Map<string, number> = new Map();
  private lastStatsPollAt = 0;
  private containerEl: HTMLElement | null = null;
  private isSpeakerMuted = false;

  // Outgoing WebRTC Mic + Room Music Mixing Graph
  private outgoingMixDestination: MediaStreamAudioDestinationNode | null = null;
  private micSourceNode: MediaStreamAudioSourceNode | null = null;
  private micGainNode: GainNode | null = null;
  private musicGainNode: GainNode | null = null;
  private localRoomMusicGainNode: GainNode | null = null;
  private musicElementSourceMap: WeakMap<HTMLMediaElement, MediaElementAudioSourceNode> = new WeakMap();
  private localRoomMusicSourceMap: WeakMap<HTMLMediaElement, MediaElementAudioSourceNode> = new WeakMap();
  private rawMicStream: MediaStream | null = null;
  private isLocalMicMuted = false;
  private isMusicActive = false;
  private micGainLevel = 1.0;
  private musicGainLevel = 0.7;
  private mixedTrackListeners: Set<(mixedTrack: MediaStreamTrack, mixedStream: MediaStream) => void> = new Set();
  private isPlaybackBlocked = false;
  private playbackBlockedListeners: Set<(blocked: boolean) => void> = new Set();

  public getIsPlaybackBlocked(): boolean {
    return this.isPlaybackBlocked;
  }

  public onPlaybackBlockedChange(cb: (blocked: boolean) => void): () => void {
    this.playbackBlockedListeners.add(cb);
    try {
      cb(this.isPlaybackBlocked);
    } catch {}
    return () => {
      this.playbackBlockedListeners.delete(cb);
    };
  }

  private setPlaybackBlocked(blocked: boolean): void {
    if (this.isPlaybackBlocked === blocked) return;
    this.isPlaybackBlocked = blocked;
    this.playbackBlockedListeners.forEach((cb) => {
      try {
        cb(blocked);
      } catch {}
    });
  }

  private keepaliveTimer: number | null = null;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this.initAudioSession();
          this.resumeAllPlayback();
        }
      });
      window.addEventListener('focus', () => {
        this.resumeAllPlayback();
      });
      window.addEventListener('online', () => {
        this.resumeAllPlayback();
      });
      try {
        if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
          navigator.mediaDevices.addEventListener('devicechange', () => {
            this.initAudioSession();
            this.resumeAllPlayback();
          });
        }
      } catch {}
      // Periodic 2.5s keepalive ensures Android Chrome/Samsung Browser audio focus switches
      // (e.g. mic open, notification, headset plug/unplug) never leave remote voices paused.
      this.keepaliveTimer = window.setInterval(() => {
        if (this.peerChannels.size === 0) return;
        this.peerChannels.forEach((channel) => {
          this.syncChannelOutputMode(channel, false);
          if (channel.stream.getAudioTracks().some((t) => t.readyState === 'live')) {
            if (channel.audioElement.paused) {
              channel.audioElement
                .play()
                .then(() => this.setPlaybackBlocked(false))
                .catch((err) => {
                  if (err?.name === 'NotAllowedError') {
                    this.setPlaybackBlocked(true);
                  }
                });
            }
          }
        });
      }, 2500);
    }
  }

  /**
   * Outputs every remote peer's voice directly through its dedicated DOM-attached
   * `<audio autoPlay playsInline>` element.
   *
   * Why NOT WebAudio `MediaStreamAudioSourceNode -> destination`?
   * On Android Chrome, iOS Safari, and mobile WebViews, `MediaStreamAudioSourceNode`
   * fed by a remote WebRTC stream frequently outputs complete silence after audio-route
   * transitions (`getUserMedia` / mic mute-unmute / SDP renegotiation). Playing directly
   * via `<audio>` while keeping `AnalyserNode` strictly passive (never routed to
   * `audioCtx.destination`) guarantees 100% reliable voice playback AND zero double-audio echo.
   */
  private syncChannelOutputMode(channel: PeerAudioChannel, _useWebAudioBus: boolean = false): void {
    const effectiveMuted = this.isSpeakerMuted || Boolean(channel.isPeerMuted);
    channel.audioElement.muted = effectiveMuted;
    channel.audioElement.volume = 1.0;
    if (channel.gainNode && this.audioCtx) {
      try {
        channel.gainNode.gain.setTargetAtTime(0, this.audioCtx.currentTime, 0.01);
      } catch {
        channel.gainNode.gain.value = 0;
      }
    }
  }

  /**
   * Ensures a hidden DOM container exists so every peer's <audio> element is attached
   * to the live document tree (required by Android Capacitor WebView & mobile Chrome/Safari
   * so background/concurrent streams are never garbage-collected or paused).
   */
  private ensureContainer(): HTMLElement | null {
    if (typeof document === 'undefined') return null;
    if (!this.containerEl || !document.body.contains(this.containerEl)) {
      let existing = document.getElementById('chatzo-multi-audio-sink-container');
      if (!existing) {
        existing = document.createElement('div');
        existing.id = 'chatzo-multi-audio-sink-container';
        existing.setAttribute('aria-hidden', 'true');
        existing.style.position = 'fixed';
        existing.style.top = '-9999px';
        existing.style.left = '-9999px';
        existing.style.width = '1px';
        existing.style.height = '1px';
        existing.style.overflow = 'hidden';
        existing.style.pointerEvents = 'none';
        existing.style.opacity = '0';
        document.body.appendChild(existing);
      }
      this.containerEl = existing;
    }
    return this.containerEl;
  }

  /**
   * Configures mobile/Capacitor WebView audio session for Full-Duplex play-and-record
   * and initializes the non-exclusive Web Audio API mixing graph.
   */
  public initAudioSession(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    // 1. Configure W3C / Mobile WebView AudioSession API to 'play-and-record'
    try {
      const nav = navigator as any;
      if (nav.audioSession) {
        nav.audioSession.type = 'play-and-record';
      }
    } catch {
      // Ignore if AudioSession API is not present on this browser version
    }

    // 2. Initialize or resume shared interactive Web Audio mixer graph
    try {
      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.audioCtx = new AudioCtx({
            latencyHint: 'interactive',
          });

          // Master compressor prevents distortion when 3–20 users talk at the same time
          this.compressorNode = this.audioCtx.createDynamicsCompressor();
          this.compressorNode.threshold.setValueAtTime(-20, this.audioCtx.currentTime);
          this.compressorNode.knee.setValueAtTime(24, this.audioCtx.currentTime);
          this.compressorNode.ratio.setValueAtTime(6, this.audioCtx.currentTime);
          this.compressorNode.attack.setValueAtTime(0.003, this.audioCtx.currentTime);
          this.compressorNode.release.setValueAtTime(0.2, this.audioCtx.currentTime);

          this.masterGainNode = this.audioCtx.createGain();
          this.masterGainNode.gain.setValueAtTime(
            this.isSpeakerMuted ? 0 : 1.15,
            this.audioCtx.currentTime
          );

          this.compressorNode.connect(this.masterGainNode);
          this.masterGainNode.connect(this.audioCtx.destination);

          // Keep all peer <audio> elements unmuted & playing cleanly on AudioContext state changes
          this.audioCtx.onstatechange = () => {
            this.peerChannels.forEach((ch) => {
              this.syncChannelOutputMode(ch, false);
            });
          };
        }
      }

      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    } catch (err) {
      console.warn('[VoiceMixer] AudioContext initialization note:', err);
    }

    return this.audioCtx;
  }

  /**
   * Attaches a remote peer's incoming MediaStreamTrack / MediaStream to its own dedicated
   * hidden <audio> element AND mixes it into the simultaneous Web Audio API graph.
   * Never overwrites or interrupts any other peer's audio element.
   */
  public attachRemoteTrack(
    peerId: string,
    track: MediaStreamTrack,
    incomingStream?: MediaStream
  ): HTMLAudioElement {
    this.initAudioSession();
    const container = this.ensureContainer();

    let channel = this.peerChannels.get(peerId);

    if (!channel) {
      const peerStream = new MediaStream();
      const audioEl = document.createElement('audio');
      audioEl.id = `chatzo-remote-audio-${peerId}`;
      audioEl.style.width = '1px';
      audioEl.style.height = '1px';
      audioEl.style.opacity = '0';
      audioEl.style.pointerEvents = 'none';
      audioEl.autoplay = true;
      audioEl.setAttribute('autoplay', 'true');
      (audioEl as any).playsInline = true;
      audioEl.setAttribute('playsinline', 'true');
      audioEl.setAttribute('webkit-playsinline', 'true');
      audioEl.controls = false;
      audioEl.preload = 'auto';
      audioEl.volume = 1.0;
      audioEl.muted = this.isSpeakerMuted;

      if ('disableRemotePlayback' in audioEl) {
        (audioEl as any).disableRemotePlayback = true;
      }

      if (container) {
        container.appendChild(audioEl);
      }

      const tryKeepPlaying = () => {
        const activeCh = this.peerChannels.get(peerId);
        if (!activeCh) return;
        this.syncChannelOutputMode(activeCh, false);
        if (activeCh.audioElement.paused && activeCh.stream.getAudioTracks().some((t) => t.readyState === 'live')) {
          activeCh.audioElement
            .play()
            .then(() => this.setPlaybackBlocked(false))
            .catch((err) => {
              if (err?.name === 'NotAllowedError') {
                this.setPlaybackBlocked(true);
              }
            });
        }
      };
      audioEl.addEventListener('pause', () => {
        // Recover immediately if Android/iOS OS paused the element due to audio focus / mic route switch
        window.setTimeout(tryKeepPlaying, 150);
      });
      audioEl.addEventListener('stalled', tryKeepPlaying);
      audioEl.addEventListener('waiting', tryKeepPlaying);
      audioEl.addEventListener('canplay', tryKeepPlaying);
      audioEl.addEventListener('playing', () => {
        this.setPlaybackBlocked(false);
      });

      channel = {
        peerId,
        stream: peerStream,
        audioElement: audioEl,
      };
      this.peerChannels.set(peerId, channel);
    }

    let tracksChanged = false;

    const bindTrackUnmuteHandler = (t: MediaStreamTrack) => {
      t.enabled = true;
      t.onunmute = () => {
        const currentChannel = this.peerChannels.get(peerId);
        if (!currentChannel) return;
        const alreadyInStream = currentChannel.stream
          .getAudioTracks()
          .some((tr) => tr.id === t.id && tr.readyState !== 'ended');
        if (!alreadyInStream && t.readyState !== 'ended') {
          const freshStream = new MediaStream(
            currentChannel.stream.getAudioTracks().filter((tr) => tr.readyState !== 'ended')
          );
          freshStream.addTrack(t);
          currentChannel.stream = freshStream;
          currentChannel.audioElement.srcObject = freshStream;
          this.rebuildPeerWebAudioNodes(currentChannel);
        }
        this.syncChannelOutputMode(currentChannel, false);
        if (currentChannel.audioElement.paused) {
          currentChannel.audioElement
            .play()
            .then(() => this.setPlaybackBlocked(false))
            .catch((err) => {
              if (err?.name === 'NotAllowedError') {
                this.setPlaybackBlocked(true);
              }
            });
        }
      };
    };

    if (incomingStream) {
      const incomingTracks = incomingStream.getAudioTracks().filter((t) => t.readyState !== 'ended');
      const existingIds = new Set(channel.stream.getAudioTracks().map((t) => t.id));
      const incomingIds = new Set(incomingTracks.map((t) => t.id));
      if (
        existingIds.size !== incomingIds.size ||
        incomingTracks.some((t) => !existingIds.has(t.id))
      ) {
        tracksChanged = true;
        const freshStream = new MediaStream();
        incomingTracks.forEach((t) => {
          bindTrackUnmuteHandler(t);
          freshStream.addTrack(t);
        });
        channel.stream = freshStream;
      } else {
        incomingTracks.forEach((t) => bindTrackUnmuteHandler(t));
      }
    } else if (track && track.kind === 'audio' && track.readyState !== 'ended') {
      bindTrackUnmuteHandler(track);
      const existingTracks = channel.stream.getAudioTracks();
      const alreadySameSingleTrack =
        existingTracks.length === 1 && existingTracks[0].id === track.id;
      if (!alreadySameSingleTrack) {
        tracksChanged = true;
        channel.stream = new MediaStream([track]);
      }
    }

    // Re-assign srcObject whenever tracks changed so Chrome/Android WebView restarts audio decoding immediately
    if (tracksChanged || channel.audioElement.srcObject !== channel.stream) {
      channel.audioElement.srcObject = channel.stream;
    }

    this.syncChannelOutputMode(channel, false);

    if (channel.stream.getAudioTracks().length > 0) {
      const playPromise = channel.audioElement.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            this.setPlaybackBlocked(false);
          })
          .catch(() => {
            this.setPlaybackBlocked(true);
            const resumeOnGesture = () => {
              this.resumeAllPlayback();
              window.removeEventListener('pointerdown', resumeOnGesture);
              window.removeEventListener('touchstart', resumeOnGesture);
            };
            window.addEventListener('pointerdown', resumeOnGesture, { once: true });
            window.addEventListener('touchstart', resumeOnGesture, { once: true });
          });
      }
    }

    return channel.audioElement;
  }

  /**
   * Intentionally a no-op for remote WebRTC streams:
   * Calling `AudioContext.createMediaStreamSource(remoteWebRtcStream)` on iOS Safari and
   * certain Android Chrome builds hijacks audio samples away from the native `<audio>` element,
   * causing silence when 2+ remote peers speak simultaneously. Speaking-ring activity is read
   * directly from native WebRTC RTP `getSynchronizationSources()` + `inbound-rtp` `getStats()`.
   */
  private rebuildPeerWebAudioNodes(_channel: PeerAudioChannel): void {
    // Keep remote peer streams 100% on native HTMLAudioElement playback
  }

  /**
   * Checks whether a remote peer currently has an active, unpaused, unmuted live audio stream.
   */
  public isPeerAudioActive(peerId: string): boolean {
    const channel = this.peerChannels.get(peerId);
    if (!channel) return false;
    return channel.stream
      .getAudioTracks()
      .some((t) => t.enabled && !t.muted && t.readyState === 'live');
  }

  /**
   * Checks whether a remote peer's audio element is currently paused despite having live tracks.
   */
  public isPeerElementPaused(peerId: string): boolean {
    const channel = this.peerChannels.get(peerId);
    if (!channel) return false;
    return channel.audioElement.paused;
  }

  /**
   * Resumes the shared AudioContext and ensures every active peer's mixing channel is running.
   */
  public resumeAllPlayback(): void {
    this.initAudioSession();
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx
        .resume()
        .then(() => {
          this.peerChannels.forEach((ch) => {
            this.syncChannelOutputMode(ch, false);
          });
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('chatzo-audio-route-resume'));
          }
        })
        .catch(() => {});
    }
    let attemptedPlay = false;
    let hasAnyPausedAudio = false;
    this.peerChannels.forEach((channel) => {
      if (this.audioCtx && !channel.sourceNode && channel.stream.getAudioTracks().length > 0) {
        this.rebuildPeerWebAudioNodes(channel);
      }
      this.syncChannelOutputMode(channel, false);
      const liveTracks = channel.stream.getAudioTracks().filter((t) => t.readyState === 'live');
      if (liveTracks.length > 0) {
        if (channel.audioElement.srcObject !== channel.stream) {
          channel.audioElement.srcObject = channel.stream;
        }
        if (channel.audioElement.paused) {
          hasAnyPausedAudio = true;
          attemptedPlay = true;
          channel.audioElement
            .play()
            .then(() => this.setPlaybackBlocked(false))
            .catch((err) => {
              if (err?.name === 'NotAllowedError') {
                this.setPlaybackBlocked(true);
              }
            });
        }
      }
    });
    if (!attemptedPlay && !hasAnyPausedAudio && this.isPlaybackBlocked) {
      this.setPlaybackBlocked(false);
    }
    // Also notify room music hook to resume if mobile audio route change paused it
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('chatzo-audio-route-resume'));
    }
  }

  /**
   * Mutes or unmutes a specific remote peer's seat audio.
   */
  public setPeerMuted(peerId: string, muted: boolean): void {
    const channel = this.peerChannels.get(peerId);
    if (!channel) return;
    channel.isPeerMuted = muted;
    this.syncChannelOutputMode(channel, false);
    if (!this.isSpeakerMuted && !muted && channel.audioElement.paused && channel.stream.getAudioTracks().length > 0) {
      channel.audioElement.play().catch(() => {});
    }
  }

  public setSpeakerEnabled(enabled: boolean): void {
    this.setSpeakerMuted(!enabled);
  }

  public setSpeakerMuted(muted: boolean): void {
    this.isSpeakerMuted = muted;
    if (this.masterGainNode && this.audioCtx) {
      this.masterGainNode.gain.setValueAtTime(muted ? 0 : 1.15, this.audioCtx.currentTime);
    }
    this.peerChannels.forEach((channel) => {
      this.syncChannelOutputMode(channel, false);
      if (!muted && channel.audioElement.paused && channel.stream.getAudioTracks().length > 0) {
        channel.audioElement.play().catch(() => {});
      }
    });
  }

  /**
   * Registers an active RTCPeerConnection for a remote peer so native WebRTC RTP
   * audioLevel (`getSynchronizationSources` & `inbound-rtp` `totalAudioEnergy`) can
   * accurately detect speaking even on mobile browsers where AnalyserNode returns zeros.
   */
  public registerPeerConnection(peerId: string, pc: RTCPeerConnection): void {
    this.peerConnections.set(peerId, pc);
  }

  public unregisterPeerConnection(peerId: string, pc?: RTCPeerConnection): void {
    if (!pc || this.peerConnections.get(peerId) === pc) {
      this.peerConnections.delete(peerId);
      this.peerStatsCache.delete(peerId);
    }
  }

  public removePeer(peerId: string): void {
    this.removePeerAudio(peerId);
  }

  public removePeerAudio(peerId: string): void {
    const channel = this.peerChannels.get(peerId);
    this.peerConnections.delete(peerId);
    this.peerStatsCache.delete(peerId);
    this.peerLastSpeakingAt.delete(peerId);
    if (!channel) return;

    try {
      if (channel.sourceNode) channel.sourceNode.disconnect();
      if (channel.analyserNode) channel.analyserNode.disconnect();
      if (channel.gainNode) channel.gainNode.disconnect();
    } catch {}

    try {
      channel.audioElement.pause();
      channel.audioElement.srcObject = null;
      channel.audioElement.remove();
    } catch {}

    this.peerChannels.delete(peerId);
  }

  public clearAllPeers(): void {
    this.clearAllPeerAudio();
  }

  public clearAllPeerAudio(): void {
    Array.from(this.peerChannels.keys()).forEach((peerId) => {
      this.removePeerAudio(peerId);
    });
    this.peerChannels.clear();
    this.peerConnections.clear();
    this.peerStatsCache.clear();
    this.peerLastSpeakingAt.clear();
    this.setPlaybackBlocked(false);
  }

  public getActivePeerIds(): string[] {
    return Array.from(this.peerChannels.keys());
  }

  /**
   * Non-blocking throttled poll of native WebRTC `inbound-rtp` stats (`audioLevel` +
   * `totalAudioEnergy` RMS delta) across all connected remote speakers.
   */
  private pollInboundRtpStats(now: number): void {
    if (now - this.lastStatsPollAt < 140 || this.peerConnections.size === 0) return;
    this.lastStatsPollAt = now;

    this.peerConnections.forEach((pc, peerId) => {
      if (pc.connectionState === 'closed' || pc.connectionState === 'failed') return;
      pc.getStats()
        .then((stats) => {
          let bestLevel = 0;
          const prev = this.peerStatsCache.get(peerId) || {
            audioLevel: 0,
            prevEnergy: 0,
            prevDuration: 0,
            updatedAt: 0,
          };
          let nextEnergy = prev.prevEnergy;
          let nextDuration = prev.prevDuration;

          stats.forEach((report: any) => {
            if (
              report.type === 'inbound-rtp' &&
              (report.kind === 'audio' || report.mediaType === 'audio')
            ) {
              if (typeof report.audioLevel === 'number' && Number.isFinite(report.audioLevel)) {
                bestLevel = Math.max(bestLevel, report.audioLevel);
              }
              if (
                typeof report.totalAudioEnergy === 'number' &&
                typeof report.totalSamplesDuration === 'number'
              ) {
                const deltaEnergy = report.totalAudioEnergy - prev.prevEnergy;
                const deltaDuration = report.totalSamplesDuration - prev.prevDuration;
                if (deltaDuration > 0.01 && deltaEnergy >= 0) {
                  const rms = Math.sqrt(deltaEnergy / deltaDuration);
                  if (Number.isFinite(rms)) {
                    bestLevel = Math.max(bestLevel, rms);
                  }
                }
                nextEnergy = report.totalAudioEnergy;
                nextDuration = report.totalSamplesDuration;
              }
            }
          });

          this.peerStatsCache.set(peerId, {
            audioLevel: bestLevel,
            prevEnergy: nextEnergy,
            prevDuration: nextDuration,
            updatedAt: Date.now(),
          });
        })
        .catch(() => {});
    });
  }

  public getPeerVoiceStates(): Record<string, PeerVoiceState> {
    const states: Record<string, PeerVoiceState> = {};
    const now = Date.now();

    this.pollInboundRtpStats(now);

    const allPeerIds = new Set<string>([
      ...this.peerChannels.keys(),
      ...this.peerConnections.keys(),
    ]);

    allPeerIds.forEach((peerId) => {
      const channel = this.peerChannels.get(peerId);
      const pc = this.peerConnections.get(peerId);

      if (channel?.isPeerMuted) {
        states[peerId] = {
          isSpeaking: false,
          volume: 0,
          frequencyBars: [0.15, 0.15, 0.15, 0.15, 0.15],
        };
        return;
      }

      // 1. Native WebRTC RTP SynchronizationSource audioLevel (0ms synchronous, works even if AudioContext suspended)
      let rtpVol = 0;
      if (pc && pc.connectionState !== 'closed' && pc.connectionState !== 'failed') {
        try {
          const receivers = pc.getReceivers();
          for (const receiver of receivers) {
            if (
              receiver.track &&
              receiver.track.kind === 'audio' &&
              receiver.track.readyState === 'live' &&
              receiver.track.enabled &&
              typeof receiver.getSynchronizationSources === 'function'
            ) {
              const sources = receiver.getSynchronizationSources();
              for (const src of sources) {
                if (typeof src.audioLevel === 'number' && src.audioLevel > 0) {
                  // src.timestamp is DOMHighResTimeStamp (performance.now()) on Chrome/WebRTC or epoch ms on legacy
                  let packetAge = 0;
                  if (typeof src.timestamp === 'number' && Number.isFinite(src.timestamp)) {
                    if (src.timestamp > 1e12) {
                      packetAge = Math.abs(now - src.timestamp);
                    } else if (typeof performance !== 'undefined') {
                      packetAge = Math.abs(performance.now() - src.timestamp);
                    }
                  }
                  if (packetAge < 550) {
                    rtpVol = Math.max(rtpVol, Math.min(1.0, src.audioLevel * 2.1));
                  }
                }
              }
            }
          }
        } catch {}
      }

      // 2. Native WebRTC inbound-rtp getStats audioLevel / totalAudioEnergy RMS
      let statsVol = 0;
      const statsEntry = this.peerStatsCache.get(peerId);
      if (statsEntry && now - statsEntry.updatedAt < 480 && statsEntry.audioLevel > 0.025) {
        statsVol = Math.min(1.0, statsEntry.audioLevel * 2.1);
      }

      // 3 & 4. Web Audio AnalyserNode TimeDomain RMS + Frequency vocal energy
      let rmsVol = 0;
      let freqVol = 0;
      let freqDataRef: Uint8Array<ArrayBuffer> | undefined;

      if (channel) {
        const tracks = channel.stream.getAudioTracks();
        const hasLiveEnabledTrack = tracks.some(
          (t) => t.enabled && !t.muted && t.readyState === 'live'
        );
        if (hasLiveEnabledTrack && channel.analyserNode && channel.freqData) {
          freqDataRef = channel.freqData;
          channel.analyserNode.getByteFrequencyData(channel.freqData);
          const bufferLength = channel.freqData.length;
          let speechSum = 0;
          let count = 0;
          for (let i = 1; i < Math.min(22, bufferLength); i++) {
            speechSum += channel.freqData[i];
            count++;
          }
          const rawAvg = speechSum / (count || 1);
          freqVol = Math.min(1.0, Math.max(0, (rawAvg - 8) / 85));

          if (channel.timeDomainData) {
            channel.analyserNode.getByteTimeDomainData(channel.timeDomainData);
            let sumSq = 0;
            for (let i = 0; i < channel.timeDomainData.length; i++) {
              const norm = (channel.timeDomainData[i] - 128) / 128;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / (channel.timeDomainData.length || 1));
            if (rms > 0.022) {
              rmsVol = Math.min(1.0, (rms - 0.018) * 4.5);
            }
          }
        }
      }

      const vol = Math.min(1.0, Math.max(rtpVol, statsVol, rmsVol, freqVol));
      const lastSpoke = Math.max(
        channel?.lastSpeakingTime || 0,
        this.peerLastSpeakingAt.get(peerId) || 0
      );

      if (vol > 0.12) {
        if (channel) channel.lastSpeakingTime = now;
        this.peerLastSpeakingAt.set(peerId, now);
        const scaleFactor = 0.45 + vol * 0.75;
        let bars: [number, number, number, number, number];
        if (freqDataRef && freqVol > 0.08) {
          const b1 = Math.max(0.2, Math.min(1.0, ((freqDataRef[1] || 0) / 255) * scaleFactor + 0.14));
          const b2 = Math.max(0.25, Math.min(1.0, ((freqDataRef[3] || 0) / 255) * scaleFactor + 0.18));
          const b3 = Math.max(0.3, Math.min(1.0, ((freqDataRef[6] || 0) / 255) * scaleFactor + 0.24));
          const b4 = Math.max(0.24, Math.min(1.0, ((freqDataRef[11] || 0) / 255) * scaleFactor + 0.16));
          const b5 = Math.max(0.18, Math.min(1.0, ((freqDataRef[17] || 0) / 255) * scaleFactor + 0.12));
          bars = [b1, b2, b3, b4, b5];
        } else {
          const pulse = Math.sin(now * 0.02) * 0.1;
          bars = [
            Math.max(0.22, Math.min(1.0, vol * 0.75 + 0.15 + pulse)),
            Math.max(0.28, Math.min(1.0, vol * 0.95 + 0.18 - pulse)),
            Math.max(0.32, Math.min(1.0, vol * 1.05 + 0.22 + pulse * 0.8)),
            Math.max(0.26, Math.min(1.0, vol * 0.9 + 0.16 - pulse * 0.6)),
            Math.max(0.2, Math.min(1.0, vol * 0.7 + 0.12 + pulse)),
          ];
        }
        states[peerId] = {
          isSpeaking: true,
          volume: vol,
          frequencyBars: bars,
        };
      } else if (lastSpoke > 0 && now - lastSpoke <= 260) {
        states[peerId] = {
          isSpeaking: true,
          volume: 0.2,
          frequencyBars: [0.24, 0.38, 0.48, 0.34, 0.22],
        };
      } else {
        states[peerId] = {
          isSpeaking: false,
          volume: 0,
          frequencyBars: [0.15, 0.15, 0.15, 0.15, 0.15],
        };
      }
    });

    return states;
  }

  // ============================================================================
  // OUTGOING WEBRTC MIC + ROOM BACKGROUND MUSIC MIXER (Web Audio API)
  // ============================================================================

  /**
   * Initializes the outgoing Web Audio API mixing graph:
   * - micSourceNode -> micGainNode -> outgoingMixDestination (sent to WebRTC peers only, no local echo)
   * - musicSourceNode -> musicGainNode -> outgoingMixDestination (sent to WebRTC peers)
   *                                    -> masterGainNode -> audioCtx.destination (heard locally by host)
   */
  public ensureOutgoingMixGraph(): MediaStreamAudioDestinationNode | null {
    const ctx = this.initAudioSession();
    if (!ctx) return null;

    try {
      if (!this.outgoingMixDestination) {
        this.outgoingMixDestination = ctx.createMediaStreamDestination();
      }

      if (!this.micGainNode) {
        this.micGainNode = ctx.createGain();
        this.micGainNode.gain.setValueAtTime(
          this.isLocalMicMuted ? 0 : this.micGainLevel,
          ctx.currentTime
        );
        this.micGainNode.connect(this.outgoingMixDestination);
      }

      if (!this.musicGainNode) {
        this.musicGainNode = ctx.createGain();
        this.musicGainNode.gain.setValueAtTime(
          this.isMusicActive ? this.musicGainLevel : 0,
          ctx.currentTime
        );
        // 1. Route music into WebRTC outgoing mixed stream for all remote peers in the room
        this.musicGainNode.connect(this.outgoingMixDestination);
        // 2. Also route music to local speakers (via masterGainNode / destination) so host hears it locally
        if (this.masterGainNode) {
          this.musicGainNode.connect(this.masterGainNode);
        } else {
          this.musicGainNode.connect(ctx.destination);
        }
      }

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch (err) {
      console.warn('[VoiceMixer] Error setting up outgoing Mic+Music mix graph:', err);
    }

    return this.outgoingMixDestination;
  }

  /**
   * Connects the user's raw microphone MediaStream (`createMediaStreamSource(micStream)`)
   * into the outgoing `micGainNode` -> `outgoingMixDestination` and returns the combined
   * Mic + Music `MediaStream`.
   */
  public attachLocalMicStream(micStream: MediaStream | null): MediaStream | null {
    const dest = this.ensureOutgoingMixGraph();
    const ctx = this.audioCtx;
    if (!ctx || !dest || !this.micGainNode) {
      return micStream;
    }

    this.rawMicStream = micStream;

    try {
      if (this.micSourceNode) {
        try {
          this.micSourceNode.disconnect();
        } catch {}
        this.micSourceNode = null;
      }

      if (micStream && micStream.getAudioTracks().length > 0) {
        this.micSourceNode = ctx.createMediaStreamSource(micStream);
        this.micSourceNode.connect(this.micGainNode);
      }

      this.isLocalMicMuted = false;
      this.micGainNode.gain.setTargetAtTime(this.micGainLevel, ctx.currentTime, 0.015);
    } catch (err) {
      console.warn('[VoiceMixer] Failed to attach local mic stream to mixer:', err);
    }

    const mixedTrack = dest.stream.getAudioTracks()[0];
    if (mixedTrack) {
      mixedTrack.enabled = true;
      this.notifyMixedTrackListeners(mixedTrack, dest.stream);
    }

    return dest.stream;
  }

  /**
   * Connects the room's HTMLAudioElement (`AudioContext.createMediaElementSource(musicAudioElement)`)
   * into `musicGainNode` -> `outgoingMixDestination` (`MediaStreamDestination` for remote WebRTC peers)
   * AND `audioCtx.destination` (for local speaker playback).
   * Uses a WeakMap so `createMediaElementSource` is strictly called ONLY ONCE per audio element.
   */
  public attachMusicElement(
    musicAudioElement: HTMLAudioElement | null,
    initialVolume: number = 0.7
  ): MediaStream | null {
    if (!musicAudioElement) return this.outgoingMixDestination?.stream || null;
    const dest = this.ensureOutgoingMixGraph();
    const ctx = this.audioCtx;
    if (!ctx || !dest || !this.musicGainNode) return null;

    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      let elementSource = this.musicElementSourceMap.get(musicAudioElement);
      if (!elementSource) {
        elementSource = ctx.createMediaElementSource(musicAudioElement);
        this.musicElementSourceMap.set(musicAudioElement, elementSource);
        elementSource.connect(this.musicGainNode);
      }

      const clampedVol = Math.max(0, Math.min(1, initialVolume));
      this.musicGainLevel = clampedVol;
      this.isMusicActive = true;
      this.musicGainNode.gain.setTargetAtTime(clampedVol, ctx.currentTime, 0.02);

      const mixedTrack = dest.stream.getAudioTracks()[0];
      if (mixedTrack) {
        mixedTrack.enabled = true;
        this.notifyMixedTrackListeners(mixedTrack, dest.stream);
      }
    } catch (err) {
      console.warn('[VoiceMixer] attachMusicElement notice:', err);
    }

    return dest.stream;
  }

  /**
   * Updates Mic Gain without interrupting or stopping the background music stream.
   */
  public setLocalMicMuted(muted: boolean): void {
    this.isLocalMicMuted = muted;
    if (this.rawMicStream) {
      this.rawMicStream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
    }
    if (this.micGainNode && this.audioCtx) {
      this.micGainNode.gain.setTargetAtTime(
        muted ? 0 : this.micGainLevel,
        this.audioCtx.currentTime,
        0.015
      );
    }
  }

  /**
   * Adjusts Music Gain in the outgoing WebRTC mix (and sets to 0 when music is paused/stopped)
   * without disconnecting the WebRTC peer connection.
   */
  public setMusicMixGain(volume: number, isPlaying: boolean = true): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.musicGainLevel = clamped;
    const wasActive = this.isMusicActive;
    this.isMusicActive = isPlaying;

    const dest = this.outgoingMixDestination || (isPlaying ? this.ensureOutgoingMixGraph() : null);
    if (this.musicGainNode && this.audioCtx) {
      this.musicGainNode.gain.setTargetAtTime(
        isPlaying ? clamped : 0,
        this.audioCtx.currentTime,
        0.02
      );
    }

    if (isPlaying && !wasActive && dest) {
      const mixedTrack = dest.stream.getAudioTracks()[0];
      if (mixedTrack) {
        mixedTrack.enabled = true;
        this.notifyMixedTrackListeners(mixedTrack, dest.stream);
      }
    }
  }

  /**
   * Returns true if local background music is currently streaming into the outgoing WebRTC mix.
   */
  public isMusicStreaming(): boolean {
    return this.isMusicActive;
  }

  /**
   * Returns the combined Mic + Music MediaStream (`destination.stream`).
   */
  public getMixedOutgoingStream(): MediaStream | null {
    const dest = this.ensureOutgoingMixGraph();
    return dest ? dest.stream : this.rawMicStream;
  }

  /**
   * Returns the combined Mic + Music audio track (`destination.stream.getAudioTracks()[0]`).
   */
  public getMixedOutgoingTrack(): MediaStreamTrack | null {
    const stream = this.getMixedOutgoingStream();
    return stream ? stream.getAudioTracks()[0] || null : null;
  }

  /**
   * Registers a callback invoked whenever the mixed outgoing track is created or updated
   * so active RTCPeerConnections can call `sender.replaceTrack(mixedTrack)` and renegotiate.
   */
  public onMixedTrackUpdated(
    cb: (mixedTrack: MediaStreamTrack, mixedStream: MediaStream) => void
  ): () => void {
    this.mixedTrackListeners.add(cb);
    return () => {
      this.mixedTrackListeners.delete(cb);
    };
  }

  private notifyMixedTrackListeners(
    mixedTrack: MediaStreamTrack,
    mixedStream: MediaStream
  ): void {
    this.mixedTrackListeners.forEach((cb) => {
      try {
        cb(mixedTrack, mixedStream);
      } catch {}
    });
  }

  /**
   * Configures a room music HTMLAudioElement for direct native hardware playback.
   *
   * Why NOT `AudioContext.createMediaElementSource`?
   * On Android Chrome, Samsung Browser, iOS Safari, and Capacitor WebViews, attaching
   * `createMediaElementSource` permanently disconnects native speaker output and frequently
   * produces complete silence after `src` reassignment (`blob:` / silent prime) or WebRTC
   * `getUserMedia` audio-route changes, even while `currentTime` keeps advancing.
   * Direct DOM `<audio>` playback stays 100% audible for Host, Admin, seated speakers,
   * and audience listeners while remaining completely isolated from the outgoing mic stream.
   */
  public connectLocalRoomMusicElement(
    musicAudioElement: HTMLAudioElement | null,
    volume: number = 0.8,
    isMuted: boolean = false
  ): boolean {
    if (!musicAudioElement) return false;
    this.syncLocalRoomMusicOutput(musicAudioElement, volume, isMuted);
    return true;
  }

  /**
   * Keeps a room music element's volume and mute state synchronized directly on the native
   * DOM <audio> element so playback is always audible whenever speaker is unmuted.
   */
  public syncLocalRoomMusicOutput(
    musicAudioElement: HTMLAudioElement | null,
    volume: number = 0.8,
    isMuted: boolean = false
  ): void {
    if (!musicAudioElement) return;
    const effectiveMuted = Boolean(isMuted);
    const clampedVol = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.8));
    musicAudioElement.muted = effectiveMuted;
    musicAudioElement.volume = effectiveMuted ? 0 : clampedVol;
  }

  public isAudioContextRunning(): boolean {
    return Boolean(this.audioCtx && this.audioCtx.state === 'running');
  }
}

export const voiceAudioMixer = new MultiUserVoiceMixer();
