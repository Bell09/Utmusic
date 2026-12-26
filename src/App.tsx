import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import {
  registerMediaSessionHandlers,
  updateMediaSessionMetadata,
  updateMediaSessionPlaybackState,
  updateMediaSessionPositionState,
} from './audio/mediaSession';
import {
  clearAllLocalAudioTracks,
  deleteLocalAudioTrack,
  getLocalAudioStats,
  loadAllLocalAudioTracks,
  probeAudioFileDurationMs,
  saveLocalAudioRecord,
} from './store/localAudioDb';
import {
  clearAccessToken,
  getAuthErrorMessage,
  getSessionMeta,
  googleSignIn,
  initAuth,
  logout,
  type AuthUser,
} from './auth/youtubeAuth';
import {
  fetchAudiusTrending,
  fetchGuestMusicFeed,
  fetchYouTubePlaylistTracks,
  fetchYouTubeUserLibrary,
  InsufficientScopeError,
  isNonOAuthSessionToken,
  UnauthorizedError,
} from './data/musicApi';
import {
  applyQuickThemePreset,
  computeVibrantBg,
  loadState,
  saveState,
} from './store/storage';
import {
  computeDynamicTextPalette,
  defaultGradientColors,
  gradientColorsFromHexPair,
  hexToRgb,
  rgbCss,
  type GradientColors,
  type RGB,
} from './styling/gradientTheme';
import {
  DEFAULT_AUDIO_FX,
  type AppSettingsState,
  type AudioFx,
  type EqSettings,
  type NavTab,
  type Playlist,
  type QuickThemeId,
  type RepeatMode,
  type StoredState,
  type Track,
} from './types/music';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { AudioEffectsModal } from './components/AudioEffectsModal';
import { ConnectScreen } from './components/ConnectScreen';
import { EqualizerModal } from './components/EqualizerView';
import { ExploreView } from './components/ExploreView';
import { HomeView } from './components/HomeView';
import { LibraryView, type LibTab } from './components/LibraryView';
import { MiniPlayer } from './components/MiniPlayer';
import { NavBar, type RailSection } from './components/NavBar';
import { NowPlayingSheet } from './components/NowPlayingSheet';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlaylistModal } from './components/PlaylistModal';
import { SearchView } from './components/SearchView';
import { SettingsView } from './components/SettingsView';

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [sessionIssuedAt, setSessionIssuedAt] = useState<number | null>(null);

  const [store, setStore] = useState<StoredState>(() => loadState());
  const [ytTracks, setYtTracks] = useState<Track[]>([]);
  const [ytLikedTracks, setYtLikedTracks] = useState<Track[]>([]);
  const [ytPlaylists, setYtPlaylists] = useState<Playlist[]>([]);
  const [subscribedArtists, setSubscribedArtists] = useState<
    Array<{ id: string; name: string; artworkUrl?: string }>
  >([]);
  const [audiusTracks, setAudiusTracks] = useState<Track[]>([]);
  const [guestQuickPicks, setGuestQuickPicks] = useState<Track[]>([]);
  const [guestTrending, setGuestTrending] = useState<Track[]>([]);
  const [guestPlaylists, setGuestPlaylists] = useState<Playlist[]>([]);
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [localAudioBytes, setLocalAudioBytes] = useState(0);
  const [isLoadingMusic, setIsLoadingMusic] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [playerNotice, setPlayerNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [lastTabBeforeSettings, setLastTabBeforeSettings] = useState<NavTab>('home');
  const [libraryTab, setLibraryTab] = useState<LibTab>('songs');

  const activeSection: RailSection = useMemo(() => {
    if (activeTab === 'home') return 'quick_picks';
    if (activeTab === 'explore') return 'explore';
    if (activeTab === 'search') return 'search';
    if (activeTab === 'settings') return 'settings';
    if (libraryTab === 'playlists') return 'playlists';
    return 'library';
  }, [activeTab, libraryTab]);

  const handleSelectSection = useCallback((section: RailSection) => {
    if (section === 'quick_picks') {
      setActiveTab('home');
    } else if (section === 'explore') {
      setActiveTab('explore');
    } else if (section === 'search') {
      setActiveTab('search');
    } else if (section === 'settings') {
      setActiveTab((prev) => {
        if (prev !== 'settings') {
          setLastTabBeforeSettings(prev);
        }
        return 'settings';
      });
    } else if (section === 'playlists') {
      setLibraryTab('playlists');
      setActiveTab('library');
    } else {
      setLibraryTab('songs');
      setActiveTab('library');
    }
  }, []);

  const allTracks = useMemo(() => {
    const merged = [...localTracks, ...ytLikedTracks, ...ytTracks, ...audiusTracks];
    const seen = new Set<string>();
    return merged.filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }, [localTracks, ytLikedTracks, ytTracks, audiusTracks]);

  const { quickPickTracks, trendingTracks } = useMemo(() => {
    const personal = [...localTracks, ...ytLikedTracks];
    const likedSet = new Set(store.likedTrackIds);
    allTracks.forEach((t) => {
      if (likedSet.has(t.id) && !personal.some((p) => p.id === t.id)) {
        personal.push(t);
      }
    });

    const chartPool = [...ytTracks, ...guestTrending, ...audiusTracks];
    const seenChart = new Set<string>();
    const uniqueChart = chartPool.filter((t) => {
      if (seenChart.has(t.id)) return false;
      seenChart.add(t.id);
      return true;
    });

    if (personal.length >= 6) {
      const personalIds = new Set(personal.map((t) => t.id));
      const filteredChart = uniqueChart.filter((t) => !personalIds.has(t.id));
      return {
        quickPickTracks: personal,
        trendingTracks: filteredChart.length > 0 ? filteredChart : uniqueChart,
      };
    }

    const baseQuickPool = guestQuickPicks.length > 0 ? guestQuickPicks : uniqueChart;
    const splitCount = Math.min(14, Math.max(8, Math.ceil(baseQuickPool.length / 2)));
    const quick = [...personal];
    const quickIds = new Set(quick.map((t) => t.id));
    for (const t of baseQuickPool) {
      if (quick.length >= splitCount) break;
      if (!quickIds.has(t.id)) {
        quick.push(t);
        quickIds.add(t.id);
      }
    }
    const trending = uniqueChart.filter((t) => !quickIds.has(t.id));
    return {
      quickPickTracks: quick,
      trendingTracks: trending.length > 0 ? trending : uniqueChart,
    };
  }, [
    localTracks,
    ytLikedTracks,
    ytTracks,
    audiusTracks,
    guestQuickPicks,
    guestTrending,
    allTracks,
    store.likedTrackIds,
  ]);

  const allPlaylists = useMemo(
    () => [...ytPlaylists, ...guestPlaylists, ...store.playlists],
    [ytPlaylists, guestPlaylists, store.playlists]
  );

  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [volume, setVolume] = useState(0.85);
  const [activeFx, setActiveFx] = useState<AudioFx>(() => store.globalFx);

  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);

  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [playlistModalTracks, setPlaylistModalTracks] = useState<Track[]>([]);
  const [loadingPlaylistTracks, setLoadingPlaylistTracks] = useState(false);
  const [playlistModalError, setPlaylistModalError] = useState<string | null>(null);
  const [activeBgPalette, setActiveBgPalette] = useState<GradientColors>(() =>
    defaultGradientColors(true)
  );
  const [searchFabVisible, setSearchFabVisible] = useState(true);
  const scrollPositionsRef = useRef<WeakMap<EventTarget, number>>(new WeakMap());

  useEffect(() => {
    setSearchFabVisible(true);
  }, [activeTab]);

  const handleMainScrollCapture = useCallback((e: React.UIEvent<HTMLElement>) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    // Ignore horizontal-only shelves (Quick Picks, Trending, etc.)
    if (target.scrollHeight <= target.clientHeight + 8) return;

    const top = target.scrollTop;
    const prevTop = scrollPositionsRef.current.get(target) ?? top;
    scrollPositionsRef.current.set(target, top);

    if (top <= 16) {
      setSearchFabVisible(true);
      return;
    }

    const delta = top - prevTop;
    if (delta > 8) {
      setSearchFabVisible(false);
    } else if (delta < -6) {
      setSearchFabVisible(true);
    }
  }, []);

  const currentTrackRef = useRef<Track | null>(currentTrack);
  const queueRef = useRef<Track[]>(queue);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeat);
  const storeRef = useRef(store);
  const blobUrlMapRef = useRef<Map<string, string>>(new Map());
  const activeFxRef = useRef(activeFx);

  currentTrackRef.current = currentTrack;
  queueRef.current = queue;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;
  storeRef.current = store;
  activeFxRef.current = activeFx;

  // Hydrate persisted imported local songs from IndexedDB on startup
  useEffect(() => {
    let cancelled = false;
    void loadAllLocalAudioTracks().then((hydrated) => {
      if (cancelled) {
        hydrated.forEach((h) => URL.revokeObjectURL(h.objectUrl));
        return;
      }
      if (hydrated.length === 0) return;
      hydrated.forEach((h) => blobUrlMapRef.current.set(h.track.id, h.objectUrl));
      const totalBytes = hydrated.reduce((sum, h) => sum + h.sizeBytes, 0);
      setLocalTracks(hydrated.map((h) => h.track));
      setLocalAudioBytes(totalBytes);
    });

    const urlMap = blobUrlMapRef.current;
    return () => {
      cancelled = true;
      urlMap.forEach((url) => URL.revokeObjectURL(url));
      urlMap.clear();
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setSessionIssuedAt(getSessionMeta().issuedAt);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setSessionIssuedAt(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice('Your YouTube session expired. Please sign in again.');
  }, []);

  const loadMusicFeeds = useCallback(
    async (accessToken: string) => {
      setIsLoadingMusic(true);
      setLoadError(null);
      try {
        if (isNonOAuthSessionToken(accessToken)) {
          const guestFeed = await fetchGuestMusicFeed();
          setYtLikedTracks([]);
          setYtTracks([]);
          setYtPlaylists([]);
          setGuestPlaylists(guestFeed.playlists);
          setGuestQuickPicks(guestFeed.quickPicks);
          setGuestTrending(guestFeed.trending);
          setSubscribedArtists(guestFeed.artists);
          setAudiusTracks(guestFeed.tracks);
          if (guestFeed.tracks.length > 0 && !currentTrackRef.current) {
            setQueue(guestFeed.tracks);
            setCurrentTrack(guestFeed.tracks[0]);
            audioEngine.loadTrack(guestFeed.tracks[0], false, 0);
          } else if (guestFeed.tracks.length === 0) {
            setLoadError('Could not load live music charts. Check your connection and retry.');
          }
          return;
        }

        const [ytLib, audius] = await Promise.all([
          fetchYouTubeUserLibrary(accessToken),
          fetchAudiusTrending().catch(() => [] as Track[]),
        ]);

        setGuestPlaylists([]);
        setGuestQuickPicks([]);
        setGuestTrending([]);
        setYtLikedTracks(ytLib.likedTracks);
        setYtTracks(ytLib.popularTracks);
        setYtPlaylists(ytLib.playlists);
        setSubscribedArtists(ytLib.subscribedArtists);
        setAudiusTracks(audius);
        if (ytLib.apiWarning) {
          setLoadError(ytLib.apiWarning);
        }

        const initialPool = [...ytLib.likedTracks, ...ytLib.popularTracks, ...audius];
        if (initialPool.length > 0 && !currentTrackRef.current) {
          setQueue(initialPool);
          setCurrentTrack(initialPool[0]);
          audioEngine.loadTrack(initialPool[0], false, 0);
        }
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          if (isNonOAuthSessionToken(accessToken)) {
            setIsLoadingMusic(false);
            return;
          }
          handleUnauthorized();
          return;
        }
        if (err instanceof InsufficientScopeError) {
          setLoadError(
            `${err.message} Click "Re-sign in" and check the YouTube access permission box.`
          );
          return;
        }
        setLoadError('Could not load YouTube Music feed. Check network and retry.');
      } finally {
        setIsLoadingMusic(false);
      }
    },
    [handleUnauthorized]
  );

  useEffect(() => {
    if (token && !needsAuth) {
      void loadMusicFeeds(token);
    }
  }, [token, needsAuth, loadMusicFeeds]);

  const handleLogin = async (forceConsent = false) => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn(forceConsent);
      setUser(result.user);
      setToken(result.accessToken);
      setSessionIssuedAt(getSessionMeta().issuedAt);
      setNeedsAuth(false);
      setLoadError(null);
    } catch (err) {
      setAuthNotice(getAuthErrorMessage(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleContinueAsGuest = () => {
    setUser({
      uid: 'guest-user',
      displayName: 'Guest Listener',
      email: null,
      photoURL: null,
      isGuest: true,
    });
    setToken('guest-token');
    setSessionIssuedAt(null);
    setNeedsAuth(false);
    setAuthNotice(null);
  };

  const handleSignOut = async () => {
    audioEngine.pause();
    setIsPlaying(false);
    await logout();
    setYtTracks([]);
    setYtLikedTracks([]);
    setYtPlaylists([]);
    setSubscribedArtists([]);
    setToken(null);
    setUser(null);
    setSessionIssuedAt(null);
    setAuthNotice(null);
    setNeedsAuth(true);
  };

  // Persist store to localStorage
  useEffect(() => {
    saveState(store);
  }, [store]);

  // Apply theme CSS custom properties dynamically
  const effectiveAccent =
    store.settings.ambientFollowsArtwork && currentTrack
      ? currentTrack.accent
      : store.settings.accentColor;

  useEffect(() => {
    const root = document.documentElement;
    const mode = store.settings.themeMode;
    const isDark = mode !== 'light';
    const secondary = currentTrack?.accentSecondary ?? '#6366f1';

    const resolvedPalette = store.settings.ambientBackground
      ? activeBgPalette.isDark === isDark
        ? activeBgPalette
        : gradientColorsFromHexPair(effectiveAccent, secondary, isDark)
      : gradientColorsFromHexPair(effectiveAccent, secondary, isDark);

    let bg = '#000000';
    let bgRgb: RGB = [0, 0, 0];
    let surface = '#0d0d0f';
    let surfaceVariant = '#1c1c1e';
    let outline = '#2c2c2e';

    if (mode === 'light') {
      bgRgb = store.settings.ambientBackground ? resolvedPalette.base : [237, 237, 237];
      bg = store.settings.ambientBackground ? rgbCss(resolvedPalette.base) : '#ededed';
      surface = 'rgba(255,255,255,0.68)';
      surfaceVariant = 'rgba(255,255,255,0.45)';
      outline = 'rgba(15,23,42,0.12)';
    } else if (mode === 'vibrant') {
      const accentRgb = hexToRgb(effectiveAccent);
      bgRgb = [
        Math.round(accentRgb[0] * 0.16 + 8),
        Math.round(accentRgb[1] * 0.16 + 8),
        Math.round(accentRgb[2] * 0.16 + 10),
      ];
      bg = computeVibrantBg(effectiveAccent);
      surface = 'rgba(255,255,255,0.06)';
      surfaceVariant = 'rgba(255,255,255,0.12)';
      outline = 'rgba(255,255,255,0.16)';
    } else if (store.settings.ambientBackground) {
      bgRgb = resolvedPalette.base;
      bg = rgbCss(resolvedPalette.base);
      surface = 'rgba(255,255,255,0.05)';
      surfaceVariant = 'rgba(255,255,255,0.10)';
      outline = 'rgba(255,255,255,0.12)';
    }

    const dynamicText = computeDynamicTextPalette(resolvedPalette, bgRgb, effectiveAccent);

    root.style.setProperty('--bg', bg);
    root.style.setProperty('--surface', surface);
    root.style.setProperty('--surface-variant', surfaceVariant);
    root.style.setProperty('--text', dynamicText.text);
    root.style.setProperty('--text-muted', dynamicText.textMuted);
    root.style.setProperty('--text-heading', dynamicText.textHeading);
    root.style.setProperty('--accent-soft', dynamicText.accentSoft);
    root.style.setProperty('--text-on-accent', dynamicText.textOnAccent);
    root.style.setProperty('--outline', outline);
    root.style.setProperty('--accent', effectiveAccent);
    root.style.setProperty(
      '--font-ui',
      '"SFProDisplay", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    );
    root.style.setProperty(
      '--font-title',
      '"SFProDisplay", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    );
  }, [
    store.settings.themeMode,
    store.settings.ambientBackground,
    effectiveAccent,
    currentTrack?.accentSecondary,
    activeBgPalette,
  ]);

  useEffect(() => {
    audioEngine.applyEq(store.eq);
  }, [store.eq]);

  useEffect(() => {
    audioEngine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    audioEngine.applyFx(activeFx);
  }, [activeFx]);

  const playTrack = useCallback((track: Track, nextQueue?: Track[]) => {
    setPlayerNotice(null);
    if (nextQueue && nextQueue.length > 0) {
      setQueue(nextQueue);
    }

    const prevStore = storeRef.current;
    const ownFx = prevStore.trackFx[track.id];
    const resolvedFx = ownFx
      ? ownFx
      : prevStore.settings.audioFxChain
        ? prevStore.globalFx
        : DEFAULT_AUDIO_FX;

    setActiveFx(resolvedFx);
    audioEngine.applyFx(resolvedFx);
    setCurrentTrack(track);
    setIsPlaying(true);
    audioEngine.loadTrack(track, true, 0);
  }, []);

  const handleNext = useCallback(() => {
    const q = queueRef.current;
    const cur = currentTrackRef.current;
    if (q.length === 0 || !cur) return;
    if (repeatRef.current === 'one') {
      audioEngine.seek(0);
      audioEngine.play();
      setIsPlaying(true);
      return;
    }
    const idx = q.findIndex((t) => t.id === cur.id);
    if (shuffleRef.current && q.length > 1) {
      let nextIdx = idx;
      while (nextIdx === idx) {
        nextIdx = Math.floor(Math.random() * q.length);
      }
      playTrack(q[nextIdx]);
      return;
    }
    const nextIdx = (idx + 1) % q.length;
    playTrack(q[nextIdx]);
  }, [playTrack]);

  const handlePrev = useCallback(() => {
    const cur = currentTrackRef.current;
    if (!cur) return;
    if (audioEngine.getSnapshot().positionMs > 4000) {
      audioEngine.seek(0);
      return;
    }
    const q = queueRef.current;
    if (q.length === 0) return;
    const idx = q.findIndex((t) => t.id === cur.id);
    const prevIdx = (idx - 1 + q.length) % q.length;
    playTrack(q[prevIdx]);
  }, [playTrack]);

  useEffect(() => {
    audioEngine.setOnEnded(() => {
      handleNext();
    });
    audioEngine.setOnPlayStateChange((playing) => {
      setIsPlaying(playing);
    });
    audioEngine.setOnError((msg) => {
      setPlayerNotice(msg);
      window.setTimeout(() => setPlayerNotice(null), 4000);
    });
  }, [handleNext]);

  const handleTogglePlay = useCallback(() => {
    const cur = currentTrackRef.current;
    if (!cur) return;
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      audioEngine.play();
      setIsPlaying(true);
    }
  }, [isPlaying]);

  // Lock screen & headset MediaSession metadata, playback state, and controls
  useEffect(() => {
    updateMediaSessionMetadata(currentTrack);
    const snap = audioEngine.getSnapshot();
    updateMediaSessionPositionState(
      snap.positionMs,
      snap.durationMs || currentTrack?.durationMs || 0,
      activeFxRef.current.speed
    );
  }, [currentTrack]);

  useEffect(() => {
    updateMediaSessionPlaybackState(
      currentTrack ? (isPlaying ? 'playing' : 'paused') : 'none'
    );
    if (!currentTrack) return;

    const syncPos = () => {
      const snap = audioEngine.getSnapshot();
      updateMediaSessionPositionState(
        snap.positionMs,
        snap.durationMs || currentTrack.durationMs,
        activeFxRef.current.speed
      );
    };
    syncPos();
    if (!isPlaying) return;

    const id = window.setInterval(syncPos, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, currentTrack, activeFx.speed]);

  useEffect(() => {
    return registerMediaSessionHandlers({
      onPlay: () => {
        if (!currentTrackRef.current) return;
        audioEngine.play();
        setIsPlaying(true);
      },
      onPause: () => {
        audioEngine.pause();
        setIsPlaying(false);
      },
      onPreviousTrack: handlePrev,
      onNextTrack: handleNext,
      onSeekTo: (positionMs) => {
        audioEngine.seek(positionMs);
        const snap = audioEngine.getSnapshot();
        updateMediaSessionPositionState(
          positionMs,
          snap.durationMs || currentTrackRef.current?.durationMs || 0,
          activeFxRef.current.speed
        );
      },
      onSeekBy: (deltaMs) => {
        const snap = audioEngine.getSnapshot();
        const target = Math.max(0, snap.positionMs + deltaMs);
        audioEngine.seek(target);
        updateMediaSessionPositionState(
          target,
          snap.durationMs || currentTrackRef.current?.durationMs || 0,
          activeFxRef.current.speed
        );
      },
      onStop: () => {
        audioEngine.pause();
        audioEngine.seek(0);
        setIsPlaying(false);
      },
    });
  }, [handleNext, handlePrev]);

  const handleReorderQueue = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleRemoveFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const removed = prev[index];
      const next = prev.filter((_, i) => i !== index);
      if (currentTrackRef.current?.id === removed.id) {
        if (next.length > 0) {
          const fallback = next[Math.min(index, next.length - 1)];
          setCurrentTrack(fallback);
          audioEngine.loadTrack(fallback, isPlaying, 0);
        } else {
          audioEngine.pause();
          setIsPlaying(false);
          setCurrentTrack(null);
        }
      }
      return next;
    });
  }, [isPlaying]);

  const handleClearQueue = useCallback(() => {
    const cur = currentTrackRef.current;
    if (cur) {
      setQueue([cur]);
      setPlayerNotice('Upcoming queue cleared.');
    } else {
      setQueue([]);
    }
    window.setTimeout(() => setPlayerNotice(null), 2200);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleTogglePlay]);

  const handleToggleLike = useCallback((trackId: string) => {
    setStore((prev) => {
      const exists = prev.likedTrackIds.includes(trackId);
      return {
        ...prev,
        likedTrackIds: exists
          ? prev.likedTrackIds.filter((id) => id !== trackId)
          : [trackId, ...prev.likedTrackIds],
      };
    });
  }, []);

  const handleTogglePin = useCallback((trackId: string) => {
    setStore((prev) => {
      const exists = prev.speedDialIds.includes(trackId);
      return {
        ...prev,
        speedDialIds: exists
          ? prev.speedDialIds.filter((id) => id !== trackId)
          : [trackId, ...prev.speedDialIds],
      };
    });
  }, []);

  const handleFeelingLucky = () => {
    if (allTracks.length === 0) return;
    const pool = currentTrack
      ? allTracks.filter((t) => t.id !== currentTrack.id)
      : allTracks;
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? allTracks[0];
    setShuffle(true);
    playTrack(chosen, allTracks);
  };

  const handleOpenPlaylist = useCallback(
    async (pl: Playlist) => {
      setSelectedPlaylist(pl);
      setPlaylistModalError(null);

      if (pl.tracks && pl.tracks.length > 0) {
        setPlaylistModalTracks(pl.tracks);
        setLoadingPlaylistTracks(false);
        return;
      }

      if (pl.source === 'youtube' && token) {
        setPlaylistModalTracks([]);
        setLoadingPlaylistTracks(true);
        try {
          const items = await fetchYouTubePlaylistTracks(pl.id, token);
          setPlaylistModalTracks(items);
        } catch (err) {
          if (err instanceof UnauthorizedError) {
            setSelectedPlaylist(null);
            handleUnauthorized();
          } else if (err instanceof InsufficientScopeError) {
            setPlaylistModalError(
              `${err.message} Click "Re-sign in" and check the YouTube permission box.`
            );
          } else {
            setPlaylistModalError(
              err instanceof Error ? err.message : 'Could not load tracks for this playlist.'
            );
          }
        } finally {
          setLoadingPlaylistTracks(false);
        }
        return;
      }

      const plTracks = pl.trackIds
        .map((id) => allTracks.find((t) => t.id === id))
        .filter((t): t is Track => Boolean(t));
      setPlaylistModalTracks(plTracks);
      setLoadingPlaylistTracks(false);
    },
    [token, allTracks, handleUnauthorized]
  );

  const handlePlayPlaylist = async (pl: Playlist) => {
    if (pl.tracks && pl.tracks.length > 0) {
      playTrack(pl.tracks[0], pl.tracks);
      return;
    }

    if (pl.source === 'youtube' && token) {
      try {
        const items = await fetchYouTubePlaylistTracks(pl.id, token);
        if (items.length > 0) {
          playTrack(items[0], items);
        } else {
          setPlayerNotice('This YouTube playlist has no playable tracks.');
        }
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          handleUnauthorized();
        } else if (err instanceof InsufficientScopeError) {
          setLoadError(
            `${err.message} Click "Re-sign in" and check the YouTube access permission box.`
          );
          setPlayerNotice('YouTube permission required to open playlists.');
        } else {
          setPlayerNotice('Could not load YouTube playlist.');
        }
      }
      return;
    }

    const plTracks = pl.trackIds
      .map((id) => allTracks.find((t) => t.id === id))
      .filter((t): t is Track => Boolean(t));
    if (plTracks.length > 0) {
      playTrack(plTracks[0], plTracks);
    }
  };

  const handleImportFiles = (files: FileList) => {
    const palette = [
      ['#fa2d48', '#8f1d4e'],
      ['#38bdf8', '#312e81'],
      ['#10b981', '#0f766e'],
      ['#f97316', '#dc2626'],
      ['#a855f7', '#4c1d95'],
    ];

    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    void (async () => {
      const imported: Track[] = [];
      let addedBytes = 0;

      for (let idx = 0; idx < fileList.length; idx++) {
        const file = fileList[idx];
        const [c1, c2] = palette[idx % palette.length];
        const url = URL.createObjectURL(file);
        const id = `local-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
        blobUrlMapRef.current.set(id, url);

        const cleanName = file.name.replace(/\.[^.]+$/, '');
        const durationMs = await probeAudioFileDurationMs(file);
        const qualityLabel = file.type.includes('flac') ? 'Lossless FLAC' : 'Local Audio';
        const coverGradient = `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`;
        const year = new Date().getFullYear();

        const track: Track = {
          id,
          title: cleanName,
          artist: 'Local File',
          album: 'Device Library',
          year,
          durationMs,
          moods: ['autoplay'],
          genre: 'Local',
          accent: c1,
          accentSecondary: c2,
          coverGradient,
          audioUrl: url,
          source: 'local',
          isLocal: true,
          qualityLabel,
        };

        try {
          await saveLocalAudioRecord({
            id,
            title: cleanName,
            artist: 'Local File',
            album: 'Device Library',
            year,
            durationMs,
            accent: c1,
            accentSecondary: c2,
            coverGradient,
            qualityLabel,
            fileName: file.name,
            mimeType: file.type || 'audio/mpeg',
            sizeBytes: file.size,
            addedAt: Date.now() + idx,
            blob: file,
          });
          addedBytes += file.size;
        } catch {
          setPlayerNotice('Imported for this session (browser storage full).');
          window.setTimeout(() => setPlayerNotice(null), 3500);
        }

        imported.push(track);
      }

      if (addedBytes > 0) {
        setLocalAudioBytes((prev) => prev + addedBytes);
      }
      setLocalTracks((prev) => [...imported, ...prev]);
      if (imported[0]) {
        playTrack(imported[0], [...imported, ...allTracks]);
      }
    })();
  };

  const handleDeleteLocalTrack = useCallback((trackId: string) => {
    const existingUrl = blobUrlMapRef.current.get(trackId);
    if (existingUrl) {
      URL.revokeObjectURL(existingUrl);
      blobUrlMapRef.current.delete(trackId);
    }

    setLocalTracks((prev) => prev.filter((t) => t.id !== trackId));
    setQueue((prev) => {
      const next = prev.filter((t) => t.id !== trackId);
      if (currentTrackRef.current?.id === trackId) {
        audioEngine.pause();
        setIsPlaying(false);
        const fallback = next[0] ?? null;
        setCurrentTrack(fallback);
        if (fallback) audioEngine.loadTrack(fallback, false, 0);
      }
      return next;
    });

    void deleteLocalAudioTrack(trackId).then(async () => {
      const stats = await getLocalAudioStats();
      setLocalAudioBytes(stats.totalBytes);
    });
  }, []);

  const handleClearLocalAudio = useCallback(() => {
    blobUrlMapRef.current.forEach((url) => URL.revokeObjectURL(url));
    blobUrlMapRef.current.clear();

    setLocalTracks([]);
    setLocalAudioBytes(0);
    setQueue((prev) => {
      const next = prev.filter((t) => !t.isLocal);
      if (currentTrackRef.current?.isLocal) {
        audioEngine.pause();
        setIsPlaying(false);
        const fallback = next[0] ?? null;
        setCurrentTrack(fallback);
        if (fallback) audioEngine.loadTrack(fallback, false, 0);
      }
      return next;
    });
    void clearAllLocalAudioTracks();
  }, []);

  const handleChangeFx = (nextFx: AudioFx) => {
    setActiveFx(nextFx);
    if (!currentTrack) return;
    const locked = Boolean(store.trackFx[currentTrack.id]);
    setStore((prev) => ({
      ...prev,
      globalFx: prev.settings.audioFxChain || !locked ? nextFx : prev.globalFx,
      trackFx: locked
        ? { ...prev.trackFx, [currentTrack.id]: nextFx }
        : prev.trackFx,
    }));
  };

  const handleToggleFxLock = () => {
    if (!currentTrack) return;
    setStore((prev) => {
      const currentlyLocked = Boolean(prev.trackFx[currentTrack.id]);
      if (currentlyLocked) {
        const rest = { ...prev.trackFx };
        delete rest[currentTrack.id];
        return { ...prev, trackFx: rest };
      }
      return {
        ...prev,
        trackFx: { ...prev.trackFx, [currentTrack.id]: activeFx },
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<AppSettingsState>) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleApplyQuickTheme = (preset: QuickThemeId) => {
    setStore((prev) => ({
      ...prev,
      settings: applyQuickThemePreset(prev.settings, preset),
    }));
  };

  const handleChangeEq = (nextEq: EqSettings) => {
    setStore((prev) => ({ ...prev, eq: nextEq }));
  };

  const handleCreatePlaylist = (name: string, description: string) => {
    const newPl: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      description,
      trackIds: currentTrack ? [currentTrack.id] : [],
      accent: effectiveAccent,
      accentSecondary: currentTrack?.accentSecondary ?? '#6366f1',
      createdAt: Date.now(),
      source: 'local',
    };
    setStore((prev) => ({ ...prev, playlists: [newPl, ...prev.playlists] }));
  };

  const handleDeletePlaylist = (playlistId: string) => {
    setStore((prev) => ({
      ...prev,
      playlists: prev.playlists.filter((p) => p.id !== playlistId),
    }));
  };

  const handleAddTrackToPlaylist = (playlistId: string, trackId: string) => {
    setStore((prev) => ({
      ...prev,
      playlists: prev.playlists.map((p) =>
        p.id === playlistId && !p.trackIds.includes(trackId)
          ? { ...p, trackIds: [...p.trackIds, trackId] }
          : p
      ),
    }));
  };

  if (isCheckingAuth) {
    return (
      <div className="h-screen w-screen bg-black text-white flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#fa2d48]" />
      </div>
    );
  }

  if (needsAuth) {
    return (
      <ConnectScreen
        onSignIn={() => void handleLogin(false)}
        onContinueAsGuest={handleContinueAsGuest}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden relative bg-[var(--bg)] text-[var(--text)] transition-[background-color,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
      <OfflineIndicator />

      <AmbientBackdrop
        enabled={store.settings.ambientBackground}
        artworkUrl={currentTrack?.artworkUrl}
        primaryColor={effectiveAccent}
        secondaryColor={currentTrack?.accentSecondary ?? '#6366f1'}
        themeMode={store.settings.themeMode}
        motion={store.settings.backgroundMotion ?? 'flowing'}
        onPaletteChange={setActiveBgPalette}
      />

      <div
        className={`h-full shrink-0 overflow-hidden transition-[width,opacity,transform] duration-320 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          activeTab === 'settings'
            ? 'w-0 opacity-0 -translate-x-3 pointer-events-none'
            : 'w-[36px] sm:w-[42px] opacity-100 translate-x-0'
        }`}
      >
        <NavBar
          activeTab={activeTab}
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          appStyle={store.settings.appStyle}
          themeMode={store.settings.themeMode}
          accent={effectiveAccent}
        />
      </div>

      <main
        onScrollCapture={handleMainScrollCapture}
        className="flex-1 h-full overflow-y-auto relative z-10 min-w-0"
      >
        {playerNotice && (
          <div className="animate-toast-enter fixed top-4 right-4 lg:right-[380px] z-50 px-4 py-2.5 rounded-2xl bg-zinc-900/90 border border-white/15 text-xs text-white shadow-xl backdrop-blur-xl">
            {playerNotice}
          </div>
        )}

        {activeTab === 'home' && (
          <div key="page-home" className="animate-view-enter min-h-full">
            <HomeView
              tracks={allTracks}
              quickPickTracks={quickPickTracks}
              trendingTracks={trendingTracks}
              playlists={allPlaylists}
              subscribedArtists={subscribedArtists}
              speedDialIds={store.speedDialIds}
              likedIds={store.likedTrackIds}
              hiddenArtists={store.hiddenArtists}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              isLoading={isLoadingMusic}
              loadError={loadError}
              accent={effectiveAccent}
              appStyle={store.settings.appStyle}
              themeMode={store.settings.themeMode}
              dialTileStyle={store.settings.dialTileStyle}
              dialColumns={store.settings.dialColumns}
              onRetryLoad={() => token && void loadMusicFeeds(token)}
              onReconnect={() => void handleLogin(true)}
              onPlayTrack={playTrack}
              onOpenPlaylist={(pl) => void handleOpenPlaylist(pl)}
              onPlayPlaylist={(pl) => void handlePlayPlaylist(pl)}
              onTogglePin={handleTogglePin}
              onToggleLike={handleToggleLike}
              onFeelingLucky={handleFeelingLucky}
            />
          </div>
        )}

        {activeTab === 'explore' && (
          <div key="page-explore" className="animate-view-enter min-h-full">
            <ExploreView
              tracks={allTracks}
              trendingTracks={trendingTracks}
              subscribedArtists={subscribedArtists}
              likedIds={store.likedTrackIds}
              hiddenArtists={store.hiddenArtists}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              accent={effectiveAccent}
              onPlayTrack={playTrack}
              onToggleLike={handleToggleLike}
            />
          </div>
        )}

        {activeTab === 'library' && (
          <div key="page-library" className="animate-view-enter min-h-full">
            <LibraryView
              tracks={allTracks}
              ytLikedTracks={ytLikedTracks}
              localTracks={localTracks}
              playlists={allPlaylists}
              subscribedArtists={subscribedArtists}
              likedIds={store.likedTrackIds}
              speedDialIds={store.speedDialIds}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              externalTab={libraryTab}
              onTabChange={setLibraryTab}
              apiWarning={loadError}
              accent={effectiveAccent}
              appStyle={store.settings.appStyle}
              themeMode={store.settings.themeMode}
              onPlayTrack={playTrack}
              onToggleLike={handleToggleLike}
              onTogglePin={handleTogglePin}
              onImportFiles={handleImportFiles}
              onDeleteLocalTrack={handleDeleteLocalTrack}
              onCreatePlaylist={handleCreatePlaylist}
              onDeletePlaylist={handleDeletePlaylist}
              onOpenPlaylist={(pl) => void handleOpenPlaylist(pl)}
              onPlayPlaylist={(pl) => void handlePlayPlaylist(pl)}
              onAddTrackToPlaylist={handleAddTrackToPlaylist}
              onReconnect={() => void handleLogin(true)}
              onRetryLoad={() => token && void loadMusicFeeds(token)}
            />
          </div>
        )}

        {activeTab === 'search' && (
          <div key="page-search" className="animate-view-enter min-h-full">
            <SearchView
              accessToken={token}
              playlists={allPlaylists}
              searchHistory={store.searchHistory}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              accent={effectiveAccent}
              appStyle={store.settings.appStyle}
              themeMode={store.settings.themeMode}
              onPlayTrack={playTrack}
              onPlayPlaylist={(pl) => void handlePlayPlaylist(pl)}
              onAddHistory={(q) =>
                setStore((prev) => ({
                  ...prev,
                  searchHistory: [q, ...prev.searchHistory.filter((item) => item !== q)].slice(0, 8),
                }))
              }
              onClearHistory={() => setStore((prev) => ({ ...prev, searchHistory: [] }))}
              onUnauthorized={handleUnauthorized}
            />
          </div>
        )}

        {activeTab === 'settings' && (
          <div key="page-settings" className="animate-view-enter h-full">
            <SettingsView
              user={user}
              isGuest={Boolean(user?.isGuest || isNonOAuthSessionToken(token))}
              isSigningIn={isLoggingIn}
              authNotice={authNotice}
              sessionIssuedAt={sessionIssuedAt}
              settings={store.settings}
              store={store}
              localAudioCount={localTracks.length}
              localAudioBytes={localAudioBytes}
              onUpdateSettings={handleUpdateSettings}
              onApplyQuickTheme={handleApplyQuickTheme}
              onOpenEqualizer={() => setEqOpen(true)}
              onOpenEffects={() => setEffectsOpen(true)}
              onSignIn={() => void handleLogin(false)}
              onRefreshSession={() => {
                if (token && !isNonOAuthSessionToken(token)) {
                  void loadMusicFeeds(token);
                } else {
                  void handleLogin(true);
                }
              }}
              onSignOut={() => void handleSignOut()}
              onBack={() => setActiveTab(lastTabBeforeSettings === 'settings' ? 'home' : lastTabBeforeSettings)}
              onClearSearchHistory={() => setStore((prev) => ({ ...prev, searchHistory: [] }))}
              onResetSpeedDial={() => setStore((prev) => ({ ...prev, speedDialIds: [] }))}
              onClearLocalAudio={handleClearLocalAudio}
              onImportBackup={(next) => setStore(next)}
            />
          </div>
        )}
      </main>

      <NowPlayingSheet
        track={currentTrack}
        queue={queue}
        isPlaying={isPlaying}
        isLiked={
          currentTrack
            ? store.likedTrackIds.includes(currentTrack.id) ||
              ytLikedTracks.some((y) => y.id === currentTrack.id)
            : false
        }
        shuffle={shuffle}
        repeat={repeat}
        volume={volume}
        fx={activeFx}
        layout={store.settings.playerLayout}
        progressBarStyle={store.settings.progressBarStyle}
        playerStyle={store.settings.playerStyle}
        appStyle={store.settings.appStyle}
        themeMode={store.settings.themeMode}
        accent={effectiveAccent}
        expanded={playerExpanded}
        ambientBackground={store.settings.ambientBackground}
        backgroundMotion={store.settings.backgroundMotion ?? 'flowing'}
        onClose={() => setPlayerExpanded(false)}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onToggleLike={() => currentTrack && handleToggleLike(currentTrack.id)}
        onToggleShuffle={() => setShuffle((v) => !v)}
        onCycleRepeat={() =>
          setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
        }
        onChangeVolume={setVolume}
        onSelectTrack={(t) => playTrack(t)}
        onReorderQueue={handleReorderQueue}
        onRemoveFromQueue={handleRemoveFromQueue}
        onClearQueue={handleClearQueue}
        onOpenEffects={() => setEffectsOpen(true)}
        onOpenEq={() => setEqOpen(true)}
      />

      <div
        className={`fixed bottom-3.5 right-3.5 lg:right-[376px] z-30 flex flex-col items-end gap-3 pointer-events-none transition-[transform,opacity,left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          playerExpanded
            ? 'translate-y-4 opacity-0 lg:translate-y-0 lg:opacity-100'
            : 'translate-y-0 opacity-100'
        } ${
          !playerExpanded && currentTrack
            ? 'left-3.5 lg:left-auto'
            : 'left-auto'
        }`}
      >
        {activeTab !== 'search' && (
          <button
            type="button"
            onClick={() => setActiveTab('search')}
            aria-label="Search"
            aria-hidden={!searchFabVisible}
            tabIndex={searchFabVisible ? 0 : -1}
            title="Search"
            className={`smooth-interactive w-[56px] h-[56px] rounded-[18px] flex items-center justify-center shrink-0 backdrop-blur-xl border transition-[opacity,transform,background-color,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              searchFabVisible
                ? `opacity-100 translate-y-0 scale-100 ${
                    playerExpanded
                      ? 'pointer-events-none lg:pointer-events-auto cursor-pointer'
                      : 'pointer-events-auto cursor-pointer'
                  }`
                : 'opacity-0 translate-y-5 scale-90 pointer-events-none'
            } ${
              store.settings.themeMode === 'light'
                ? 'bg-white/45 hover:bg-white/60 border-black/[0.16] text-[var(--text)] shadow-[0_10px_28px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.65)]'
                : 'bg-black/22 hover:bg-black/32 border-white/[0.22] text-[var(--text)] shadow-[0_10px_28px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.12)]'
            }`}
          >
            <Search className="w-[22px] h-[22px]" strokeWidth={2.1} />
          </button>
        )}

        {!playerExpanded && currentTrack && (
          <div className="w-full pointer-events-auto">
            <MiniPlayer
              track={currentTrack}
              isPlaying={isPlaying}
              isLiked={
                store.likedTrackIds.includes(currentTrack.id) ||
                ytLikedTracks.some((y) => y.id === currentTrack.id)
              }
              shape={store.settings.miniPlayerShape}
              appStyle={store.settings.appStyle}
              themeMode={store.settings.themeMode}
              accent={effectiveAccent}
              onExpand={() => setPlayerExpanded(true)}
              onTogglePlay={handleTogglePlay}
              onNext={handleNext}
              onPrev={handlePrev}
              onToggleLike={() => handleToggleLike(currentTrack.id)}
            />
          </div>
        )}
      </div>

      <AudioEffectsModal
        open={effectsOpen}
        onClose={() => setEffectsOpen(false)}
        fx={activeFx}
        trackTitle={currentTrack?.title ?? 'No track'}
        lockToSong={currentTrack ? Boolean(store.trackFx[currentTrack.id]) : false}
        chainAcrossQueue={store.settings.audioFxChain}
        accent={effectiveAccent}
        appStyle={store.settings.appStyle}
        themeMode={store.settings.themeMode}
        onChangeFx={handleChangeFx}
        onToggleLock={handleToggleFxLock}
        onToggleChain={() =>
          handleUpdateSettings({ audioFxChain: !store.settings.audioFxChain })
        }
        onOpenEqualizer={() => setEqOpen(true)}
      />

      <EqualizerModal
        open={eqOpen}
        onClose={() => setEqOpen(false)}
        eq={store.eq}
        accent={effectiveAccent}
        appStyle={store.settings.appStyle}
        themeMode={store.settings.themeMode}
        onChange={handleChangeEq}
      />

      <PlaylistModal
        playlist={selectedPlaylist}
        tracks={playlistModalTracks}
        loading={loadingPlaylistTracks}
        error={playlistModalError}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        likedIds={store.likedTrackIds}
        accent={effectiveAccent}
        appStyle={store.settings.appStyle}
        themeMode={store.settings.themeMode}
        onClose={() => setSelectedPlaylist(null)}
        onRetry={() => selectedPlaylist && void handleOpenPlaylist(selectedPlaylist)}
        onReconnect={() => {
          setSelectedPlaylist(null);
          void handleLogin(true);
        }}
        onPlayTrack={(t, q) => playTrack(t, q)}
        onPlayAll={() => {
          if (playlistModalTracks.length > 0) {
            playTrack(playlistModalTracks[0], playlistModalTracks);
          }
        }}
        onToggleLike={handleToggleLike}
      />
    </div>
  );
}
