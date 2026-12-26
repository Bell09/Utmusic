import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { AuthUser } from '../auth/youtubeAuth';
import { ACCENT_SWATCHES } from '../data/catalog';
import { clearLyricsCache, getLyricsCacheCount } from '../data/musicApi';
import { PWAInstallButton } from './PWAInstallButton';
import type {
  AppSettingsState,
  AppStyle,
  DialTileStyle,
  MiniPlayerShape,
  QuickThemeId,
  StoredState,
  ThemeMode,
} from '../types/music';

type SettingsSection =
  | 'account'
  | 'appearance'
  | 'player'
  | 'cache'
  | 'database';

const SECTIONS: Array<{ id: SettingsSection; label: string; title: string }> = [
  { id: 'account', label: 'Account', title: 'Account' },
  { id: 'appearance', label: 'Appearance', title: 'Appearance' },
  { id: 'player', label: 'Player', title: 'Player & Audio' },
  { id: 'cache', label: 'Cache', title: 'Cache' },
  { id: 'database', label: 'Database', title: 'Database' },
];

const YOUTUBE_MUSIC_URL = 'https://music.youtube.com/';

interface SettingsViewProps {
  user: AuthUser | null;
  isGuest: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  sessionIssuedAt: number | null;
  settings: AppSettingsState;
  store: StoredState;
  localAudioCount?: number;
  localAudioBytes?: number;
  onUpdateSettings: (patch: Partial<AppSettingsState>) => void;
  onApplyQuickTheme: (preset: QuickThemeId) => void;
  onOpenEqualizer: () => void;
  onOpenEffects: () => void;
  onSignIn: () => void;
  onRefreshSession: () => void;
  onSignOut: () => void;
  onBack: () => void;
  onClearSearchHistory: () => void;
  onResetSpeedDial: () => void;
  onClearLocalAudio?: () => void;
  onImportBackup: (next: StoredState) => void;
}

function estimateLocalStorageBytes(): number {
  try {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      total += k.length + (localStorage.getItem(k)?.length ?? 0);
    }
    return total * 2;
  } catch {
    return 0;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatRelativeMinutes(timestamp: number | null): string {
  if (!timestamp) return 'just now';
  const mins = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (mins === 0) return '0 minutes ago';
  if (mins === 1) return '1 minute ago';
  return `${mins} minutes ago`;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  isGuest,
  isSigningIn,
  authNotice,
  sessionIssuedAt,
  settings,
  store,
  localAudioCount = 0,
  localAudioBytes = 0,
  onUpdateSettings,
  onOpenEqualizer,
  onOpenEffects,
  onSignIn,
  onRefreshSession,
  onSignOut,
  onBack,
  onClearSearchHistory,
  onResetSpeedDial,
  onClearLocalAudio,
  onImportBackup,
}) => {
  const [section, setSection] = useState<SettingsSection>('appearance');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [cacheVersion, setCacheVersion] = useState(0);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isLight = settings.themeMode === 'light';
  const accent = settings.accentColor;

  const activeSectionMeta = SECTIONS.find((s) => s.id === section) ?? SECTIONS[1];

  const storageBytes = useMemo(() => {
    void cacheVersion;
    return estimateLocalStorageBytes();
  }, [cacheVersion]);

  const cachedLyricsCount = useMemo(() => {
    void cacheVersion;
    return getLyricsCacheCount();
  }, [cacheVersion]);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage((cur) => (cur === msg ? null : cur)), 2800);
  };

  const handleExportBackup = () => {
    try {
      const blob = new Blob([JSON.stringify(store, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `usic-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup exported.');
    } catch {
      showToast('Could not export backup.');
    }
  };

  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StoredState;
        if (!parsed || typeof parsed !== 'object' || !parsed.settings) {
          showToast('Invalid backup file.');
          return;
        }
        onImportBackup({
          ...store,
          ...parsed,
          settings: { ...store.settings, ...parsed.settings },
        });
        showToast('Backup restored.');
      } catch {
        showToast('Could not read backup file.');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleClearLyricsCache = () => {
    try {
      const memCleared = clearLyricsCache();
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /lyric|lrc/i.test(k)) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      setCacheVersion((v) => v + 1);
      const total = memCleared + keysToRemove.length;
      showToast(total > 0 ? `Cleared ${total} cached lyric ${total === 1 ? 'entry' : 'entries'}.` : 'Lyrics cache is already empty.');
    } catch {
      showToast('Could not clear lyrics cache.');
    }
  };

  const sectionHeadingCls =
    'text-[11px] font-semibold uppercase tracking-[0.09em] pt-5 pb-1.5 text-[var(--text-heading)] transition-colors duration-500';

  const rowTitleCls =
    'text-[15px] font-medium leading-snug text-[var(--text)] transition-colors duration-500';

  const rowSubCls =
    'text-[12.5px] leading-snug mt-0.5 text-[var(--text-muted)] transition-colors duration-500';

  const toggleSwitch = (checked: boolean, onToggle: () => void, label: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`w-[48px] h-[28px] rounded-full p-[3px] transition-[background-color,border-color,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 cursor-pointer shrink-0 flex items-center border ${
        checked
          ? 'border-transparent'
          : isLight
            ? 'bg-black/15 border-black/15'
            : 'bg-black/35 border-white/25'
      }`}
      style={checked ? { backgroundColor: 'var(--accent-soft)' } : undefined}
    >
      <span
        className={`w-[20px] h-[20px] rounded-full shadow-sm transition-[transform,background-color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          checked
            ? isLight
              ? 'translate-x-[20px] bg-white'
              : 'translate-x-[20px] bg-[#131726]'
            : isLight
              ? 'translate-x-0 bg-black/45'
              : 'translate-x-0 bg-white/55'
        }`}
      />
    </button>
  );

  const cycleChoice = <T extends string>(
    current: T,
    options: readonly T[],
    onChange: (next: T) => void
  ) => {
    const idx = options.indexOf(current);
    const next = options[(idx + 1) % options.length];
    onChange(next);
  };

  return (
    <div className="h-full w-full flex overflow-hidden">
      {/* Dedicated Settings vertical navigation rail matching reference video */}
      <aside
        className="w-[46px] sm:w-[54px] shrink-0 h-full pt-4 pb-6 flex flex-col items-center bg-transparent select-none z-20"
        aria-label="Settings sections"
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          title="Back"
          className={`smooth-interactive w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0 border text-[var(--text)] ${
            isLight
              ? 'border-black/15 bg-black/5 hover:bg-black/10'
              : 'border-white/15 bg-white/6 hover:bg-white/14'
          }`}
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={2.2} />
        </button>

        <nav className="flex-1 flex flex-col items-center justify-center gap-3.5 sm:gap-4 py-3 overflow-y-auto no-scrollbar">
          {SECTIONS.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setOpenMenu(null);
                }}
                aria-current={active ? 'page' : undefined}
                className={`smooth-interactive relative flex items-center justify-center py-2.5 px-1.5 rounded-full cursor-pointer focus-visible:outline-none ${
                  active
                    ? isLight
                      ? 'bg-black/12 text-[var(--text)] scale-105'
                      : 'bg-white/16 text-[var(--text)] scale-105'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <span
                  className={`vimusic-rail-label text-[12px] sm:text-[12.5px] leading-none tracking-[0.01em] whitespace-nowrap transition-[font-weight,opacity] duration-200 ${
                    active ? 'font-semibold' : 'font-normal'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main unboxed transparent Settings content pane */}
      <div className="flex-1 min-w-0 h-full overflow-y-auto px-5 sm:px-8 pt-4 pb-44 lg:pb-12">
        <div className="max-w-xl ml-auto sm:mx-auto">
          <h1
            key={`title-${activeSectionMeta.id}`}
            className="animate-fade-soft font-title font-extrabold text-[34px] sm:text-[42px] tracking-tight leading-none text-right pb-3 text-[var(--text)] transition-colors duration-500"
          >
            {activeSectionMeta.title}
          </h1>

          {statusMessage && (
            <div
              className={`animate-toast-enter mb-3 px-3.5 py-2 rounded-2xl border text-xs font-medium text-right backdrop-blur-md text-[var(--text)] ${
                isLight ? 'bg-black/8 border-black/12' : 'bg-white/12 border-white/15'
              }`}
            >
              {statusMessage}
            </div>
          )}

          <div key={section} className="animate-tab-enter">
          {/* ACCOUNT */}
          {section === 'account' && (
            <div className="space-y-2">
              <div
                className={`rounded-3xl p-4 sm:p-5 border space-y-4 ${
                  isLight
                    ? 'border-black/12 bg-white/30'
                    : 'border-white/14 bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Account'}
                      className="w-11 h-11 rounded-full object-cover shrink-0 border border-white/15"
                    />
                  ) : (
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center font-bold shrink-0"
                      style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
                    >
                      {(user?.displayName || user?.email || 'G')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className={rowTitleCls}>
                      {isGuest
                        ? 'Guest Listener'
                        : user?.displayName || 'YouTube Music Account'}
                    </div>
                    <div className={rowSubCls}>
                      {isGuest
                        ? 'Not signed in to Google · Playing open catalog'
                        : `Connected ${formatRelativeMinutes(sessionIssuedAt)}${user?.email ? ` · ${user.email}` : ''}`}
                    </div>
                    {!isGuest && (
                      <div className={`text-[12px] mt-0.5 flex items-center gap-1 ${isLight ? 'text-emerald-700' : 'text-emerald-300/90'}`}>
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Google OAuth read-only session</span>
                      </div>
                    )}
                  </div>
                </div>

                {authNotice && (
                  <div
                    className={`rounded-2xl bg-red-500/15 border border-red-500/30 px-3 py-2 text-xs leading-relaxed ${
                      isLight ? 'text-red-700' : 'text-red-200'
                    }`}
                  >
                    {authNotice}
                  </div>
                )}

                {isGuest ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onSignIn}
                      disabled={isSigningIn}
                      className="flex-1 min-w-[180px] h-10 px-4 rounded-full bg-white text-[#1f1f1f] hover:bg-zinc-100 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className={`h-10 px-4 rounded-full border text-xs font-semibold text-[var(--text)] cursor-pointer transition-colors ${
                        isLight
                          ? 'border-black/15 hover:bg-black/6'
                          : 'border-white/20 hover:bg-white/10'
                      }`}
                    >
                      Exit guest
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <a
                        href={YOUTUBE_MUSIC_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex-1 h-10 px-4 rounded-full border text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 transition-colors ${
                          isLight
                            ? 'border-black/18 hover:bg-black/6'
                            : 'border-white/22 hover:bg-white/10'
                        }`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open YouTube Music</span>
                      </a>
                      <button
                        type="button"
                        onClick={onRefreshSession}
                        className={`h-10 px-4 rounded-full border text-xs font-semibold text-[var(--text)] flex items-center gap-1.5 cursor-pointer transition-colors ${
                          isLight
                            ? 'border-black/18 hover:bg-black/6'
                            : 'border-white/22 hover:bg-white/10'
                        }`}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Refresh</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className={`w-full h-10 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                        isLight
                          ? 'border-red-600/45 text-red-700 hover:bg-red-500/10'
                          : 'border-red-400/50 text-red-300 hover:bg-red-500/15'
                      }`}
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>

              <p className="text-[12px] leading-relaxed pt-2 text-[var(--text-muted)] transition-colors duration-500">
                Sign-in opens Google&apos;s official OAuth pop-up directly. Your access token stays only in this tab&apos;s session storage and is never sent to any third-party server.
              </p>

              <div className="pt-3">
                <PWAInstallButton accent={accent} />
              </div>
            </div>
          )}

          {/* APPEARANCE */}
          {section === 'appearance' && (
            <div className="space-y-1">
              <div className={sectionHeadingCls}>Colors</div>

              <div className="py-2.5">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'accent' ? null : 'accent')}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <div className={rowTitleCls}>Theme</div>
                    <div className={rowSubCls}>
                      {settings.ambientBackground ? 'Animated gradient' : 'Solid palette'}
                    </div>
                  </div>
                  <span
                    className="w-7 h-7 rounded-lg border border-white/25 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${accent} 0%, #6366f1 100%)`,
                    }}
                  />
                </button>
                {openMenu === 'accent' && (
                  <div className="animate-tab-enter flex flex-wrap gap-2.5 pt-3">
                    {ACCENT_SWATCHES.map((sw) => {
                      const active = accent.toLowerCase() === sw.value.toLowerCase();
                      return (
                        <button
                          key={sw.value}
                          type="button"
                          title={sw.name}
                          onClick={() => onUpdateSettings({ accentColor: sw.value })}
                          className={`smooth-interactive w-7 h-7 rounded-lg cursor-pointer ${
                            active ? 'scale-110 ring-2 ring-white' : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: sw.value }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  cycleChoice<ThemeMode>(
                    settings.themeMode,
                    ['dark', 'light', 'vibrant'],
                    (themeMode) => onUpdateSettings({ themeMode, quickTheme: 'custom' })
                  )
                }
                className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className={rowTitleCls}>Theme mode</div>
                <div className={rowSubCls}>
                  {settings.themeMode.charAt(0).toUpperCase() + settings.themeMode.slice(1)}
                </div>
              </button>

              <div className="flex items-center justify-between gap-4 py-2.5">
                <div className="min-w-0">
                  <div className={rowTitleCls}>Animated dynamic background</div>
                  <div className={rowSubCls}>Flowing gradient driven by album art colors</div>
                </div>
                {toggleSwitch(
                  settings.ambientBackground,
                  () =>
                    onUpdateSettings({
                      ambientBackground: !settings.ambientBackground,
                      quickTheme: 'custom',
                    }),
                  'Toggle animated dynamic background'
                )}
              </div>

              <div className="flex items-center justify-between gap-4 py-2.5">
                <div className="min-w-0">
                  <div className={rowTitleCls}>Dynamic artwork colors</div>
                  <div className={rowSubCls}>Match accent color to the currently playing track</div>
                </div>
                {toggleSwitch(
                  settings.ambientFollowsArtwork,
                  () =>
                    onUpdateSettings({
                      ambientFollowsArtwork: !settings.ambientFollowsArtwork,
                    }),
                  'Toggle dynamic artwork colors'
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  cycleChoice<'ambient' | 'flowing' | 'vibrant'>(
                    settings.backgroundMotion ?? 'flowing',
                    ['ambient', 'flowing', 'vibrant'],
                    (backgroundMotion) => onUpdateSettings({ backgroundMotion })
                  )
                }
                className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className={rowTitleCls}>Background motion</div>
                <div className={rowSubCls}>
                  {(settings.backgroundMotion ?? 'flowing').charAt(0).toUpperCase() +
                    (settings.backgroundMotion ?? 'flowing').slice(1)}
                </div>
              </button>

              <div className={sectionHeadingCls}>Shapes</div>

              <button
                type="button"
                onClick={() =>
                  cycleChoice<AppStyle>(
                    settings.appStyle,
                    ['glass', 'frost', 'solid'],
                    (appStyle) => onUpdateSettings({ appStyle, quickTheme: 'custom' })
                  )
                }
                className="w-full flex items-center justify-between text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div>
                  <div className={rowTitleCls}>Surface style</div>
                  <div className={rowSubCls}>
                    {settings.appStyle.charAt(0).toUpperCase() + settings.appStyle.slice(1)}
                  </div>
                </div>
                <span
                  className={`w-7 h-7 border shrink-0 ${
                    settings.appStyle === 'glass'
                      ? 'rounded-lg bg-white/10 border-white/25'
                      : settings.appStyle === 'frost'
                        ? 'rounded-md bg-white/20 border-white/20'
                        : 'rounded-sm bg-zinc-900 border-white/25'
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() =>
                  cycleChoice<MiniPlayerShape>(
                    settings.miniPlayerShape,
                    ['squared', 'circular'],
                    (miniPlayerShape) =>
                      onUpdateSettings({ miniPlayerShape, quickTheme: 'custom' })
                  )
                }
                className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className={rowTitleCls}>Mini player shape</div>
                <div className={rowSubCls}>
                  {settings.miniPlayerShape.charAt(0).toUpperCase() +
                    settings.miniPlayerShape.slice(1)}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  cycleChoice<DialTileStyle>(
                    settings.dialTileStyle,
                    ['edge', 'glass', 'none'],
                    (dialTileStyle) => onUpdateSettings({ dialTileStyle, quickTheme: 'custom' })
                  )
                }
                className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className={rowTitleCls}>Thumbnail roundness</div>
                <div className={rowSubCls}>
                  {settings.dialTileStyle === 'edge'
                    ? 'Light'
                    : settings.dialTileStyle === 'glass'
                      ? 'Medium'
                      : 'None'}
                </div>
              </button>
            </div>
          )}

          {/* PLAYER & AUDIO */}
          {section === 'player' && (
            <div className="space-y-1">
              <div className={sectionHeadingCls}>Playback</div>

              <div className="flex items-center justify-between gap-4 py-2.5">
                <div>
                  <div className={rowTitleCls}>Carry audio effects across queue</div>
                  <div className={rowSubCls}>Keep speed, reverb, and spatial effects on next track</div>
                </div>
                {toggleSwitch(
                  settings.audioFxChain,
                  () => onUpdateSettings({ audioFxChain: !settings.audioFxChain }),
                  'Toggle carry audio effects across queue'
                )}
              </div>

              <div className={sectionHeadingCls}>Audio</div>

              <button
                type="button"
                onClick={onOpenEffects}
                className="w-full flex items-center justify-between text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div>
                  <div className={rowTitleCls}>Audio Effects</div>
                  <div className={rowSubCls}>Speed, pitch shift, reverb, muffle &amp; 8D orbit</div>
                </div>
                <Sparkles className="w-4 h-4 opacity-70 shrink-0 ml-3" />
              </button>

              <button
                type="button"
                onClick={onOpenEqualizer}
                className="w-full flex items-center justify-between text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div>
                  <div className={rowTitleCls}>Advanced Equalizer</div>
                  <div className={rowSubCls}>2D tone pad, 7-band graphic EQ &amp; L/R balance</div>
                </div>
                <SlidersHorizontal className="w-4 h-4 opacity-70 shrink-0 ml-3" />
              </button>
            </div>
          )}

          {/* CACHE */}
          {section === 'cache' && (
            <div className="space-y-1">
              <div className={sectionHeadingCls}>Storage</div>

              <div className="py-2.5">
                <div className={rowTitleCls}>Browser storage</div>
                <div className={rowSubCls}>
                  {formatBytes(storageBytes)} · {store.playlists.length} playlists · {store.likedTrackIds.length} liked
                </div>
              </div>

              <button
                type="button"
                onClick={handleClearLyricsCache}
                className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className={rowTitleCls}>Clear cached lyrics</div>
                <div className={rowSubCls}>
                  {cachedLyricsCount === 0
                    ? 'No lyrics cached right now'
                    : `${cachedLyricsCount} ${cachedLyricsCount === 1 ? 'track' : 'tracks'} cached in memory`}
                </div>
              </button>

              <div className={sectionHeadingCls}>Local audio (IndexedDB)</div>

              <div className="py-2.5">
                <div className={rowTitleCls}>Saved imported songs</div>
                <div className={rowSubCls}>
                  {localAudioCount === 0
                    ? 'No local audio files saved yet'
                    : `${localAudioCount} ${localAudioCount === 1 ? 'song' : 'songs'} · ${formatBytes(localAudioBytes)} stored offline`}
                </div>
              </div>

              {onClearLocalAudio && localAudioCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClearLocalAudio();
                    showToast('Saved local songs cleared.');
                  }}
                  className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
                >
                  <div className={`${rowTitleCls} ${isLight ? 'text-red-700' : 'text-red-300'}`}>
                    Clear saved local songs
                  </div>
                  <div className={rowSubCls}>
                    Remove all imported audio blobs stored in this browser
                  </div>
                </button>
              )}
            </div>
          )}

          {/* DATABASE */}
          {section === 'database' && (
            <div className="space-y-1">
              <div className={sectionHeadingCls}>Cleanup</div>

              <button
                type="button"
                onClick={() => {
                  onResetSpeedDial();
                  showToast('Speed dial pins cleared.');
                }}
                className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className={rowTitleCls}>Reset quick picks</div>
                <div className={rowSubCls}>Clear pinned Speed dial items ({store.speedDialIds.length} pinned)</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClearSearchHistory();
                  showToast('Search history cleared.');
                }}
                className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className={rowTitleCls}>Clear search history</div>
                <div className={rowSubCls}>
                  {store.searchHistory.length === 0
                    ? 'History is empty'
                    : `${store.searchHistory.length} saved queries`}
                </div>
              </button>

              <div className={sectionHeadingCls}>Backup</div>

              <button
                type="button"
                onClick={handleExportBackup}
                className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className={rowTitleCls}>Backup</div>
                <div className={rowSubCls}>Export settings, likes, and playlists as a JSON file</div>
              </button>

              <div className={sectionHeadingCls}>Restore</div>

              <p
                className={`text-[12.5px] leading-snug py-1 transition-colors duration-500 ${
                  isLight ? 'text-amber-700' : 'text-amber-300/90'
                }`}
              >
                Existing local data will be replaced with the contents of your backup file.
              </p>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full text-left py-2.5 cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className={rowTitleCls}>Restore</div>
                <div className={rowSubCls}>Import a previously exported Usic JSON backup</div>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleRestoreBackup}
                className="hidden"
              />
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};
