import type { AudioFx, EqSettings, Track } from '../types/music';
import { EQ_FREQUENCIES } from '../types/music';

interface YTPlayerInstance {
  loadVideoById: (opts: { videoId: string; startSeconds?: number }) => void;
  cueVideoById: (opts: { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (vol: number) => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        opts: {
          width?: string | number;
          height?: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (ev: { target: YTPlayerInstance }) => void;
            onStateChange?: (ev: { data: number }) => void;
            onError?: () => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

function createReverbImpulse(ctx: AudioContext, seconds = 2.5, decay = 2.6): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const n = i / length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - n, decay);
    }
  }
  return impulse;
}

export interface EngineSnapshot {
  positionMs: number;
  durationMs: number;
  isPlaying: boolean;
  isEnded: boolean;
}

export class DialAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceBus: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private muffleFilter: BiquadFilterNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private spatialPanner: StereoPannerNode | null = null;
  private balancePanner: StereoPannerNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private lfoOsc: OscillatorNode | null = null;
  private lfoDepth: GainNode | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private mediaElSource: MediaElementAudioSourceNode | null = null;
  private directAudioEl: HTMLAudioElement | null = null;
  private usingDirectAudio = false;

  private ytPlayer: YTPlayerInstance | null = null;
  private ytReady = false;
  private ytPendingLoad: { videoId: string; autoPlay: boolean; startSec: number } | null = null;
  private ytContainerId = 'dial-yt-player';

  private currentTrack: Track | null = null;
  private isPlayingState = false;
  private positionMs = 0;
  private lastYtReportedMs = 0;
  private lastYtSyncPerf = 0;
  private seekGraceUntil = 0;

  private fx: AudioFx = { speed: 1, pitchShift: false, reverb: 0, muffle: 0, circle: 0 };
  private eq: EqSettings = {
    enabled: false,
    mode: 'dynamic',
    preset: 'Flat',
    bands: [0, 0, 0, 0, 0, 0, 0],
    toneX: 0,
    toneY: 0,
    focused: false,
    balance: 0,
  };
  private volume = 0.85;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(32));
  private onEnded: (() => void) | null = null;
  private onError: ((msg: string) => void) | null = null;
  private onPlayStateChange: ((playing: boolean) => void) | null = null;
  private reverbReady = false;

  setOnEnded(cb: () => void) {
    this.onEnded = cb;
  }

  setOnError(cb: (msg: string) => void) {
    this.onError = cb;
  }

  setOnPlayStateChange(cb: (playing: boolean) => void) {
    this.onPlayStateChange = cb;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.sourceBus = this.ctx.createGain();
      this.sourceBus.gain.value = 0.95;

      this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.frequency.value = freq;
        if (idx === 0) {
          filter.type = 'lowshelf';
        } else if (idx === EQ_FREQUENCIES.length - 1) {
          filter.type = 'highshelf';
        } else {
          filter.type = 'peaking';
          filter.Q.value = 1.1;
        }
        filter.gain.value = 0;
        return filter;
      });

      this.muffleFilter = this.ctx.createBiquadFilter();
      this.muffleFilter.type = 'lowpass';
      this.muffleFilter.frequency.value = 20000;
      this.muffleFilter.Q.value = 0.7;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1;
      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = 0;
      this.convolver = this.ctx.createConvolver();

      this.spatialPanner = this.ctx.createStereoPanner();
      this.spatialPanner.pan.value = 0;
      this.lfoOsc = this.ctx.createOscillator();
      this.lfoOsc.type = 'sine';
      this.lfoOsc.frequency.value = 0.14;
      this.lfoDepth = this.ctx.createGain();
      this.lfoDepth.gain.value = 0;
      this.lfoOsc.connect(this.lfoDepth);
      this.lfoDepth.connect(this.spatialPanner.pan);
      this.lfoOsc.start();

      this.balancePanner = this.ctx.createStereoPanner();
      this.balancePanner.pan.value = 0;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      let node: AudioNode = this.sourceBus;
      for (const f of this.eqFilters) {
        node.connect(f);
        node = f;
      }
      node.connect(this.muffleFilter);
      this.muffleFilter.connect(this.dryGain);
      this.muffleFilter.connect(this.convolver);
      this.convolver.connect(this.wetGain);

      this.dryGain.connect(this.spatialPanner);
      this.wetGain.connect(this.spatialPanner);
      this.spatialPanner.connect(this.balancePanner);
      this.balancePanner.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.applyFx(this.fx);
      this.applyEq(this.eq);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureAudioEl(): HTMLAudioElement {
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.preload = 'auto';
      this.audioEl.addEventListener('ended', () => {
        if (this.usingDirectAudio) return;
        this.isPlayingState = false;
        this.positionMs = this.getDurationMs();
        this.onEnded?.();
      });
      this.audioEl.addEventListener('error', () => {
        if (this.usingDirectAudio) return;
        const track = this.currentTrack;
        // Fallback to non-CORS direct audio for third-party podcast hosts without ACAO headers
        if (track?.audioUrl && track.isPodcastEpisode) {
          this.switchToDirectAudio(track.audioUrl, this.isPlayingState, this.positionMs);
        } else {
          this.isPlayingState = false;
          this.onError?.('Unable to stream this track right now.');
        }
      });
    }
    return this.audioEl;
  }

  private ensureDirectAudioEl(): HTMLAudioElement {
    if (!this.directAudioEl) {
      this.directAudioEl = new Audio();
      this.directAudioEl.preload = 'auto';
      this.directAudioEl.addEventListener('ended', () => {
        if (!this.usingDirectAudio) return;
        this.isPlayingState = false;
        this.positionMs = this.getDurationMs();
        this.onEnded?.();
      });
      this.directAudioEl.addEventListener('error', () => {
        if (!this.usingDirectAudio) return;
        this.isPlayingState = false;
        this.onError?.('Unable to play this episode stream.');
      });
    }
    return this.directAudioEl;
  }

  private switchToDirectAudio(url: string, autoPlay: boolean, startMs: number) {
    this.usingDirectAudio = true;
    this.audioEl?.pause();
    const el = this.ensureDirectAudioEl();
    el.src = url;
    el.currentTime = startMs / 1000;
    el.volume = this.volume;
    el.playbackRate = this.fx.speed;
    if (autoPlay) {
      this.isPlayingState = true;
      void el.play().catch(() => {
        this.isPlayingState = false;
      });
    }
  }

  private ensureYouTubePlayer(videoId: string, autoPlay: boolean, startSec: number) {
    if (this.ytPlayer && this.ytReady) {
      if (autoPlay) {
        this.ytPlayer.loadVideoById({ videoId, startSeconds: startSec });
        this.isPlayingState = true;
      } else {
        this.ytPlayer.cueVideoById({ videoId, startSeconds: startSec });
        this.isPlayingState = false;
      }
      this.ytPlayer.setVolume(Math.round(this.volume * 100));
      return;
    }

    this.ytPendingLoad = { videoId, autoPlay, startSec };

    const initPlayer = () => {
      const container = document.getElementById(this.ytContainerId);
      if (!container || !window.YT?.Player || this.ytPlayer) return;
      this.ytPlayer = new window.YT.Player(this.ytContainerId, {
        width: '100%',
        height: '100%',
        videoId,
        playerVars: {
          autoplay: autoPlay ? 1 : 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
        },
        events: {
          onReady: (ev) => {
            this.ytReady = true;
            ev.target.setVolume(Math.round(this.volume * 100));
            const pending = this.ytPendingLoad;
            this.ytPendingLoad = null;
            if (pending) {
              if (pending.autoPlay) {
                ev.target.loadVideoById({
                  videoId: pending.videoId,
                  startSeconds: pending.startSec,
                });
                this.isPlayingState = true;
              } else {
                ev.target.cueVideoById({
                  videoId: pending.videoId,
                  startSeconds: pending.startSec,
                });
              }
            }
          },
          onStateChange: (ev) => {
            if (this.currentTrack?.source !== 'youtube') return;
            const YTState = window.YT?.PlayerState;
            if (!YTState) return;
            if (ev.data === YTState.PLAYING) {
              this.isPlayingState = true;
              this.onPlayStateChange?.(true);
              try {
                this.ytPlayer?.setPlaybackRate(this.fx.speed);
              } catch {
                // Ignore unsupported rates
              }
            } else if (ev.data === YTState.PAUSED) {
              this.isPlayingState = false;
              this.onPlayStateChange?.(false);
            } else if (ev.data === YTState.ENDED) {
              this.isPlayingState = false;
              this.onPlayStateChange?.(false);
              this.onEnded?.();
            }
          },
          onError: () => {
            this.isPlayingState = false;
            this.onPlayStateChange?.(false);
            this.onError?.('This YouTube video cannot be embedded — try another track.');
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
      return;
    }

    if (!document.getElementById('yt-iframe-api-script')) {
      const tag = document.createElement('script');
      tag.id = 'yt-iframe-api-script';
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }

    window.onYouTubeIframeAPIReady = () => {
      initPlayer();
    };
  }

  loadTrack(track: Track, autoPlay: boolean, startMs = 0) {
    this.currentTrack = track;
    this.positionMs = Math.max(0, startMs);
    this.lastYtReportedMs = this.positionMs;
    this.lastYtSyncPerf = performance.now();
    this.seekGraceUntil = 0;
    this.usingDirectAudio = false;

    if (track.youtubeVideoId) {
      this.audioEl?.pause();
      this.directAudioEl?.pause();
      this.isPlayingState = autoPlay;
      this.ensureYouTubePlayer(track.youtubeVideoId, autoPlay, Math.floor(startMs / 1000));
      return;
    }

    // Pause YouTube player when playing direct/DSP stream
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // Ignore
      }
    }

    if (track.audioUrl) {
      const ctx = this.ensureContext();
      const el = this.ensureAudioEl();
      if (!this.mediaElSource && this.sourceBus) {
        this.mediaElSource = ctx.createMediaElementSource(el);
        this.mediaElSource.connect(this.sourceBus);
      }
      if (el.src !== track.audioUrl) {
        el.src = track.audioUrl;
      }
      el.currentTime = startMs / 1000;
      el.playbackRate = this.fx.speed;
      (el as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch =
        !this.fx.pitchShift;

      if (autoPlay) {
        this.isPlayingState = true;
        void el.play().catch(() => {
          this.isPlayingState = false;
        });
      } else {
        el.pause();
        this.isPlayingState = false;
      }
    } else {
      this.isPlayingState = false;
    }
  }

  play() {
    if (!this.currentTrack) return;
    this.lastYtSyncPerf = performance.now();
    if (this.currentTrack.youtubeVideoId) {
      if (this.ytPlayer && this.ytReady) {
        this.ytPlayer.playVideo();
        this.isPlayingState = true;
      } else {
        this.ensureYouTubePlayer(this.currentTrack.youtubeVideoId, true, 0);
      }
      return;
    }

    this.ensureContext();
    this.isPlayingState = true;
    if (this.usingDirectAudio && this.directAudioEl) {
      void this.directAudioEl.play().catch(() => {
        this.isPlayingState = false;
      });
    } else if (this.currentTrack.audioUrl) {
      const el = this.ensureAudioEl();
      void el.play().catch(() => {
        this.isPlayingState = false;
      });
    }
  }

  pause() {
    this.positionMs = this.getSmoothPositionMs();
    this.lastYtReportedMs = this.positionMs;
    this.lastYtSyncPerf = performance.now();
    this.isPlayingState = false;
    if (this.currentTrack?.youtubeVideoId && this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // Ignore
      }
    }
    this.audioEl?.pause();
    this.directAudioEl?.pause();
  }

  seek(ms: number) {
    if (!this.currentTrack) return;
    const duration = this.getDurationMs();
    const clamped = Math.max(0, Math.min(ms, duration || ms));
    this.positionMs = clamped;
    this.lastYtReportedMs = clamped;
    this.lastYtSyncPerf = performance.now();
    this.seekGraceUntil = this.lastYtSyncPerf + 750;

    if (this.currentTrack.youtubeVideoId && this.ytPlayer && this.ytReady) {
      this.ytPlayer.seekTo(clamped / 1000, true);
      return;
    }
    const targetEl = this.usingDirectAudio ? this.directAudioEl : this.audioEl;
    if (targetEl) {
      targetEl.currentTime = clamped / 1000;
    }
  }

  setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
    if (this.directAudioEl) {
      this.directAudioEl.volume = this.volume;
    }
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.setVolume(Math.round(this.volume * 100));
      } catch {
        // Ignore
      }
    }
  }

  applyFx(fx: AudioFx) {
    this.fx = { ...fx };
    if (this.audioEl) {
      this.audioEl.playbackRate = fx.speed;
      (this.audioEl as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch =
        !fx.pitchShift;
    }
    if (this.directAudioEl) {
      this.directAudioEl.playbackRate = fx.speed;
    }
    if (this.ytPlayer && this.ytReady && this.currentTrack?.youtubeVideoId) {
      try {
        this.ytPlayer.setPlaybackRate(fx.speed);
      } catch {
        // Ignore
      }
    }
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.muffleFilter) {
      const norm = fx.muffle / 100;
      const cutoff = norm <= 0.001 ? 20000 : 20000 * Math.pow(380 / 20000, norm);
      this.muffleFilter.frequency.setTargetAtTime(cutoff, now, 0.04);
    }

    if (this.wetGain && this.dryGain) {
      if (fx.reverb > 0 && this.convolver && !this.reverbReady) {
        this.convolver.buffer = createReverbImpulse(this.ctx, 2.0, 2.6);
        this.reverbReady = true;
      }
      const wet = (fx.reverb / 100) * 0.72;
      const dry = 1 - (fx.reverb / 100) * 0.35;
      this.wetGain.gain.setTargetAtTime(wet, now, 0.05);
      this.dryGain.gain.setTargetAtTime(dry, now, 0.05);
    }

    if (this.lfoDepth && this.lfoOsc) {
      const depth = (fx.circle / 100) * 0.95;
      const rate = 0.08 + (fx.circle / 100) * 0.22;
      this.lfoDepth.gain.setTargetAtTime(depth, now, 0.06);
      this.lfoOsc.frequency.setTargetAtTime(rate, now, 0.06);
    }
  }

  applyEq(eq: EqSettings) {
    this.eq = { ...eq, bands: [...eq.bands] };
    if (!this.ctx || this.eqFilters.length === 0) return;
    const now = this.ctx.currentTime;

    if (!eq.enabled) {
      this.eqFilters.forEach((f) => f.gain.setTargetAtTime(0, now, 0.03));
      this.balancePanner?.pan.setTargetAtTime(0, now, 0.03);
      return;
    }

    if (eq.mode === 'manual') {
      this.eqFilters.forEach((f, idx) => {
        f.gain.setTargetAtTime(eq.bands[idx] ?? 0, now, 0.03);
      });
    } else {
      const spread = eq.focused ? 1.35 : 0.9;
      const positions = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];
      this.eqFilters.forEach((f, idx) => {
        const p = positions[idx];
        const tilt = p * eq.toneX * 6.5;
        const midShape =
          (1 - Math.min(1, Math.abs(p) * spread)) * eq.toneY * 7.5 -
          Math.abs(p) * eq.toneY * 2;
        const gain = Math.max(-12, Math.min(12, tilt + midShape));
        f.gain.setTargetAtTime(gain, now, 0.03);
      });
    }

    this.balancePanner?.pan.setTargetAtTime(eq.balance, now, 0.03);
  }

  getVisualizerLevels(count = 16): number[] {
    if (!this.isPlayingState) {
      return Array.from({ length: count }, () => 0.08);
    }
    if (this.currentTrack?.youtubeVideoId || this.usingDirectAudio || !this.analyser) {
      const t = performance.now() / 220;
      return Array.from({ length: count }, (_, i) =>
        Math.max(0.14, Math.min(0.95, 0.42 + 0.38 * Math.sin(t + i * 0.65) * Math.cos(t * 0.5 - i * 0.3)))
      );
    }
    this.analyser.getByteFrequencyData(this.freqData);
    const out: number[] = [];
    for (let i = 0; i < count; i++) {
      const bin = Math.min(
        this.freqData.length - 1,
        Math.floor((i / count) * (this.freqData.length * 0.75))
      );
      out.push(Math.max(0.08, this.freqData[bin] / 255));
    }
    return out;
  }

  getDurationMs(): number {
    if (!this.currentTrack) return 0;
    if (this.currentTrack.youtubeVideoId && this.ytPlayer && this.ytReady) {
      try {
        const d = this.ytPlayer.getDuration();
        if (Number.isFinite(d) && d > 0) return d * 1000;
      } catch {
        // Ignore
      }
    }
    const targetEl = this.usingDirectAudio ? this.directAudioEl : this.audioEl;
    if (
      this.currentTrack.audioUrl &&
      targetEl &&
      Number.isFinite(targetEl.duration) &&
      targetEl.duration > 0
    ) {
      return targetEl.duration * 1000;
    }
    return this.currentTrack.durationMs;
  }

  getSmoothPositionMs(): number {
    if (!this.currentTrack) return 0;
    const now = performance.now();

    if (this.currentTrack.youtubeVideoId && this.ytPlayer && this.ytReady) {
      const dur = this.getDurationMs();
      if (now >= this.seekGraceUntil) {
        try {
          const cur = this.ytPlayer.getCurrentTime();
          if (Number.isFinite(cur)) {
            const curMs = cur * 1000;
            if (Math.abs(curMs - this.lastYtReportedMs) > 40 || !this.isPlayingState) {
              this.lastYtReportedMs = curMs;
              this.lastYtSyncPerf = now;
            }
          }
        } catch {
          // Ignore
        }
      }
      const elapsed = this.isPlayingState ? Math.min(800, now - this.lastYtSyncPerf) * this.fx.speed : 0;
      const smooth = Math.max(0, this.lastYtReportedMs + elapsed);
      this.positionMs = dur > 0 ? Math.min(dur, smooth) : smooth;
      return this.positionMs;
    }

    const targetEl = this.usingDirectAudio ? this.directAudioEl : this.audioEl;
    if (this.currentTrack.audioUrl && targetEl) {
      if (now >= this.seekGraceUntil) {
        this.positionMs = (targetEl.currentTime || 0) * 1000;
      }
    }
    return this.positionMs;
  }

  getSmoothFraction(fallbackDurationMs = 0): number {
    const pos = this.getSmoothPositionMs();
    const dur = this.getDurationMs() || fallbackDurationMs;
    if (dur <= 0) return 0;
    return Math.max(0, Math.min(1, pos / dur));
  }

  getSnapshot(): EngineSnapshot {
    const positionMs = this.getSmoothPositionMs();
    const durationMs = this.getDurationMs();
    return {
      positionMs,
      durationMs,
      isPlaying: this.isPlayingState,
      isEnded: durationMs > 0 && positionMs >= durationMs - 200,
    };
  }
}

export const audioEngine = new DialAudioEngine();
