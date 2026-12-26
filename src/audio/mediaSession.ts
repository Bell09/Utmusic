import type { Track } from '../types/music';

export interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onPreviousTrack: () => void;
  onNextTrack: () => void;
  onSeekTo: (positionMs: number) => void;
  onSeekBy: (deltaMs: number) => void;
  onStop?: () => void;
}

const DEFAULT_ARTWORK_ICON = '/pwa-512x512.png';

function safeArtworkUrl(url?: string): string {
  if (!url) return DEFAULT_ARTWORK_ICON;
  if (/^(https?:|\/)/i.test(url)) return url;
  return DEFAULT_ARTWORK_ICON;
}

function buildArtworkList(track: Track): MediaImage[] {
  const src = safeArtworkUrl(track.artworkUrl);
  if (src === DEFAULT_ARTWORK_ICON) {
    return [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ];
  }
  return [
    { src, sizes: '96x96' },
    { src, sizes: '128x128' },
    { src, sizes: '192x192' },
    { src, sizes: '256x256' },
    { src, sizes: '384x384' },
    { src, sizes: '512x512' },
  ];
}

export function isMediaSessionSupported(): boolean {
  return typeof navigator !== 'undefined' && 'mediaSession' in navigator;
}

export function updateMediaSessionMetadata(track: Track | null): void {
  if (!isMediaSessionSupported()) return;
  try {
    if (!track) {
      navigator.mediaSession.metadata = null;
      return;
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || 'Usic',
      artwork: buildArtworkList(track),
    });
  } catch {
    // Some browsers throw on malformed artwork URLs
  }
}

export function updateMediaSessionPlaybackState(
  state: 'playing' | 'paused' | 'none'
): void {
  if (!isMediaSessionSupported()) return;
  try {
    navigator.mediaSession.playbackState = state;
  } catch {
    // Ignore unsupported implementations
  }
}

export function updateMediaSessionPositionState(
  positionMs: number,
  durationMs: number,
  playbackRate = 1
): void {
  if (!isMediaSessionSupported() || !navigator.mediaSession.setPositionState) return;
  if (!Number.isFinite(durationMs) || durationMs <= 0) return;

  const duration = durationMs / 1000;
  const position = Math.max(0, Math.min(duration, (positionMs || 0) / 1000));
  const rate =
    Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;

  try {
    navigator.mediaSession.setPositionState({
      duration,
      position,
      playbackRate: rate,
    });
  } catch {
    // Ignore out-of-range errors from browser media engines
  }
}

export function registerMediaSessionHandlers(
  handlers: MediaSessionHandlers
): () => void {
  if (!isMediaSessionSupported()) return () => {};

  const setHandler = (
    action: MediaSessionAction,
    fn: MediaSessionActionHandler | null
  ) => {
    try {
      navigator.mediaSession.setActionHandler(action, fn);
    } catch {
      // Ignore unsupported actions (e.g. stop on older Safari)
    }
  };

  setHandler('play', () => handlers.onPlay());
  setHandler('pause', () => handlers.onPause());
  setHandler('previoustrack', () => handlers.onPreviousTrack());
  setHandler('nexttrack', () => handlers.onNextTrack());
  setHandler('seekto', (details) => {
    if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
      handlers.onSeekTo(details.seekTime * 1000);
    }
  });
  setHandler('seekbackward', (details) => {
    const offsetSec = details.seekOffset && details.seekOffset > 0 ? details.seekOffset : 10;
    handlers.onSeekBy(-offsetSec * 1000);
  });
  setHandler('seekforward', (details) => {
    const offsetSec = details.seekOffset && details.seekOffset > 0 ? details.seekOffset : 10;
    handlers.onSeekBy(offsetSec * 1000);
  });
  setHandler('stop', () => {
    if (handlers.onStop) handlers.onStop();
    else handlers.onPause();
  });

  return () => {
    const actions: MediaSessionAction[] = [
      'play',
      'pause',
      'previoustrack',
      'nexttrack',
      'seekto',
      'seekbackward',
      'seekforward',
      'stop',
    ];
    actions.forEach((action) => setHandler(action, null));
  };
}
