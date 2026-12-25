import {
  DEFAULT_AUDIO_FX,
  DEFAULT_EQ,
  DEFAULT_SETTINGS,
  type AppSettingsState,
  type QuickThemeId,
  type StoredState,
} from '../types/music';

const STORAGE_KEY = 'dial_music_web_state_v2';

export const DEFAULT_STATE: StoredState = {
  settings: DEFAULT_SETTINGS,
  likedTrackIds: [],
  speedDialIds: [],
  playlists: [],
  hiddenArtists: [],
  searchHistory: [],
  history: [],
  trackFx: {},
  globalFx: DEFAULT_AUDIO_FX,
  eq: DEFAULT_EQ,
  episodeProgress: {},
  subscribedShowIds: [],
  customShows: [],
  customEpisodes: [],
};

export function loadState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      globalFx: { ...DEFAULT_AUDIO_FX, ...(parsed.globalFx ?? {}) },
      eq: { ...DEFAULT_EQ, ...(parsed.eq ?? {}) },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveState(state: StoredState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function applyQuickThemePreset(
  current: AppSettingsState,
  preset: QuickThemeId
): AppSettingsState {
  if (preset === 'default') {
    return {
      ...current,
      quickTheme: 'default',
      themeMode: 'dark',
      appFont: 'allo',
      appStyle: 'frost',
      ambientBackground: true,
      ambientFollowsArtwork: true,
      playerStyle: 'follow_app',
      progressBarStyle: 'glow',
      miniPlayerShape: 'squared',
      dialTileStyle: 'edge',
      playerLayout: 'yt_music',
    };
  }
  if (preset === 'apple') {
    return {
      ...current,
      quickTheme: 'apple',
      themeMode: 'dark',
      appFont: 'classic',
      appStyle: 'glass',
      ambientBackground: false,
      ambientFollowsArtwork: true,
      playerStyle: 'follow_app',
      progressBarStyle: 'plain',
      miniPlayerShape: 'circular',
      dialTileStyle: 'glass',
      playerLayout: 'apple_music',
    };
  }
  if (preset === 'google') {
    return {
      ...current,
      quickTheme: 'google',
      themeMode: 'vibrant',
      appFont: 'allo',
      appStyle: 'solid',
      ambientBackground: false,
      ambientFollowsArtwork: true,
      playerStyle: 'follow_app',
      progressBarStyle: 'squiggle',
      miniPlayerShape: 'circular',
      dialTileStyle: 'none',
      playerLayout: 'material_you',
    };
  }
  return { ...current, quickTheme: 'custom' };
}

export function computeVibrantBg(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 250;
  const g = parseInt(clean.slice(2, 4), 16) || 45;
  const b = parseInt(clean.slice(4, 6), 16) || 72;
  const dr = Math.round(r * 0.16 + 8);
  const dg = Math.round(g * 0.16 + 8);
  const db = Math.round(b * 0.16 + 10);
  return `rgb(${dr}, ${dg}, ${db})`;
}

export function surfaceClasses(
  style: AppSettingsState['appStyle'],
  themeMode: 'dark' | 'light' | 'vibrant'
): string {
  const isLight = themeMode === 'light';
  if (style === 'glass') {
    return isLight
      ? 'bg-black/[0.04] border border-black/[0.08]'
      : 'bg-white/[0.06] border border-white/[0.08]';
  }
  if (style === 'frost') {
    return isLight
      ? 'bg-[#f4f4f6] border border-black/[0.06]'
      : 'bg-[#101012] border border-white/[0.06]';
  }
  return isLight
    ? 'bg-[#f7f7f9] border border-[#e5e5ea]'
    : 'bg-[var(--surface)] border border-[var(--outline)]';
}
