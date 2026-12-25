export type ThemeMode = 'dark' | 'light' | 'vibrant';
export type AppStyle = 'glass' | 'frost' | 'solid';
export type PlayerLayout = 'yt_music' | 'apple_music' | 'material_you';
export type ProgressBarStyle = 'glow' | 'plain' | 'squiggle';
export type MiniPlayerShape = 'squared' | 'circular';
export type DialTileStyle = 'edge' | 'glass' | 'none';
export type QuickThemeId = 'default' | 'apple' | 'google' | 'custom';
export type AppFont = 'allo' | 'classic';
export type NavTab = 'home' | 'explore' | 'library' | 'search' | 'settings';
export type MoodId = 'all' | 'workout' | 'energize' | 'feel_good' | 'relax' | 'autoplay';
export type RepeatMode = 'off' | 'all' | 'one';
export type EqualizerMode = 'dynamic' | 'manual';

export interface LyricWord {
  text: string;
  startMs: number;
  endMs: number;
}

export interface LyricLine {
  startMs: number;
  endMs: number;
  text: string;
  words?: LyricWord[];
}

export type TrackSource = 'youtube' | 'audius' | 'itunes' | 'podcast' | 'local';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: number;
  durationMs: number;
  moods: MoodId[];
  genre: string;
  accent: string;
  accentSecondary: string;
  coverGradient: string;
  artworkUrl?: string;
  audioUrl?: string;
  youtubeVideoId?: string;
  source: TrackSource;
  isLocal?: boolean;
  isPodcastEpisode?: boolean;
  showId?: string;
  publishedAt?: string;
  description?: string;
  qualityLabel: string;
  lyrics?: LyricLine[];
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  tracks?: Track[];
  itemCount?: number;
  artworkUrl?: string;
  accent: string;
  accentSecondary: string;
  createdAt: number;
  isSystem?: boolean;
  source?: 'youtube' | 'audius' | 'local';
}

export interface PodcastShow {
  id: string;
  title: string;
  author: string;
  description: string;
  artworkUrl?: string;
  accent: string;
  accentSecondary: string;
  category: string;
  rssUrl?: string;
  itunesId?: number;
  subscribed: boolean;
}

export interface AudioFx {
  speed: number;      // 0.2 to 2.0 in 0.2 steps
  pitchShift: boolean;
  reverb: number;     // 0 to 100 in 10 steps
  muffle: number;     // 0 to 100 in 10 steps
  circle: number;     // 0 to 100 in 20 steps (8D spatial orbit)
}

export interface EqSettings {
  enabled: boolean;
  mode: EqualizerMode;
  preset: string;
  bands: number[]; // 7 bands in dB (-12 to +12)
  toneX: number;   // -1 (warm) to +1 (bright)
  toneY: number;   // -1 (scooped) to +1 (mid-forward)
  focused: boolean;
  balance: number; // -1 (L) to +1 (R)
}

export interface AppSettingsState {
  quickTheme: QuickThemeId;
  themeMode: ThemeMode;
  appStyle: AppStyle;
  playerStyle: 'follow_app' | AppStyle;
  playerLayout: PlayerLayout;
  progressBarStyle: ProgressBarStyle;
  miniPlayerShape: MiniPlayerShape;
  dialTileStyle: DialTileStyle;
  appFont: AppFont;
  accentColor: string;
  ambientBackground: boolean;
  ambientFollowsArtwork: boolean;
  backgroundMotion?: 'ambient' | 'flowing' | 'vibrant';
  dialColumns: 3 | 4;
  audioFxChain: boolean; // carry across queue
}

export interface PlayEvent {
  trackId: string;
  title: string;
  artist: string;
  genre: string;
  accent: string;
  durationPlayedMs: number;
  timestamp: number;
}

export interface StoredState {
  settings: AppSettingsState;
  likedTrackIds: string[];
  speedDialIds: string[];
  playlists: Playlist[];
  hiddenArtists: string[];
  searchHistory: string[];
  history: PlayEvent[];
  trackFx: Record<string, AudioFx>;
  globalFx: AudioFx;
  eq: EqSettings;
  episodeProgress: Record<string, number>;
  subscribedShowIds: string[];
  customShows: PodcastShow[];
  customEpisodes: Track[];
}

export const DEFAULT_AUDIO_FX: AudioFx = {
  speed: 1,
  pitchShift: false,
  reverb: 0,
  muffle: 0,
  circle: 0,
};

export const EQ_FREQUENCIES = [60, 170, 400, 1000, 2400, 6000, 14000];
export const EQ_LABELS = ['60Hz', '170Hz', '400Hz', '1kHz', '2.4kHz', '6kHz', '14kHz'];

export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0],
  'Bass Boost': [6.5, 5, 2.5, 0, 0.5, 1.5, 2],
  Vocal: [-2, -1, 1.5, 4.5, 4, 1.5, -1],
  Treble: [-1, -0.5, 0, 1, 3.5, 5.5, 6.5],
  'Late Night': [3, 2, 0.5, -1, 0.5, 2, 1.5],
  Electronic: [5, 4, 0, -1.5, 1.5, 4, 5],
  Acoustic: [2.5, 1.5, 0.5, 1.5, 2.5, 2, 1.5],
};

export const DEFAULT_EQ: EqSettings = {
  enabled: false,
  mode: 'dynamic',
  preset: 'Flat',
  bands: [0, 0, 0, 0, 0, 0, 0],
  toneX: 0,
  toneY: 0,
  focused: false,
  balance: 0,
};

export const DEFAULT_SETTINGS: AppSettingsState = {
  quickTheme: 'default',
  themeMode: 'dark',
  appStyle: 'frost',
  playerStyle: 'follow_app',
  playerLayout: 'yt_music',
  progressBarStyle: 'glow',
  miniPlayerShape: 'squared',
  dialTileStyle: 'edge',
  appFont: 'allo',
  accentColor: '#fa2d48',
  ambientBackground: true,
  ambientFollowsArtwork: true,
  backgroundMotion: 'flowing',
  dialColumns: 3,
  audioFxChain: false,
};

export function isAudioFxNormal(fx: AudioFx): boolean {
  return (
    Math.abs(fx.speed - 1) < 0.001 &&
    !fx.pitchShift &&
    fx.reverb === 0 &&
    fx.muffle === 0 &&
    fx.circle === 0
  );
}

export function formatSpeed(speed: number): string {
  const rounded = Math.round(speed * 100) / 100;
  return Math.abs(rounded - Math.round(rounded)) < 0.001
    ? `${Math.round(rounded)}x`
    : `${(Math.round(rounded * 10) / 10).toFixed(1)}x`;
}

export function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}
