import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  GripVertical,
  Headphones,
  Heart,
  Infinity as InfinityIcon,
  ListMusic,
  Maximize2,
  Minimize2,
  Minus,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Trash2,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { fetchSyncedLyrics } from '../data/musicApi';
import {
  formatTime,
  isAudioFxNormal,
  type AppStyle,
  type AudioFx,
  type LyricLine,
  type PlayerLayout,
  type ProgressBarStyle,
  type RepeatMode,
  type ThemeMode,
  type Track,
} from '../types/music';
import { AmbientBackdrop, AlbumArtGlow } from './AmbientBackdrop';
import { TrackArtwork } from './ArtworkCard';
import { ProgressBar } from './ProgressBar';
import {
  computeDynamicTextPalette,
  defaultGradientColors,
  type BackgroundMotionId,
  type GradientColors,
} from '../styling/gradientTheme';
import { useAnimatedMount } from '../hooks/useAnimatedMount';

type PlayerPanelTab = 'art' | 'lyrics' | 'queue';

interface NowPlayingProps {
  track: Track | null;
  queue: Track[];
  isPlaying: boolean;
  isLiked: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  fx: AudioFx;
  layout: PlayerLayout;
  progressBarStyle: ProgressBarStyle;
  playerStyle: 'follow_app' | AppStyle;
  appStyle: AppStyle;
  themeMode: ThemeMode;
  accent: string;
  expanded: boolean;
  ambientBackground?: boolean;
  backgroundMotion?: BackgroundMotionId;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleLike: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onChangeVolume: (val: number) => void;
  onSelectTrack: (track: Track) => void;
  onReorderQueue?: (fromIndex: number, toIndex: number) => void;
  onRemoveFromQueue?: (index: number) => void;
  onClearQueue?: () => void;
  onOpenEffects: () => void;
  onOpenEq: () => void;
}

export const NowPlayingSheet: React.FC<NowPlayingProps> = React.memo(({
  track,
  queue,
  isPlaying,
  isLiked,
  shuffle,
  repeat,
  volume,
  fx,
  themeMode,
  accent,
  expanded,
  ambientBackground = true,
  backgroundMotion = 'flowing',
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleLike,
  onToggleShuffle,
  onCycleRepeat,
  onChangeVolume,
  onSelectTrack,
  onReorderQueue,
  onRemoveFromQueue,
  onClearQueue,
  onOpenEffects,
  onOpenEq,
}) => {
  const [tab, setTab] = useState<PlayerPanelTab>('art');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const queueListRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [desktopFullscreen, setDesktopFullscreen] = useState(false);
  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [lyricOffsetMs, setLyricOffsetMs] = useState(0);
  const [manualScrollActive, setManualScrollActive] = useState(false);
  const [scrubFraction, setScrubFraction] = useState<number | null>(null);
  const [playerPalette, setPlayerPalette] = useState<GradientColors>(() =>
    defaultGradientColors(true)
  );
  const [clock, setClock] = useState<{ positionMs: number; durationMs: number }>({
    positionMs: 0,
    durationMs: track?.durationMs ?? 0,
  });

  const playerText = useMemo(
    () =>
      computeDynamicTextPalette(
        playerPalette,
        playerPalette.base,
        track?.accent ?? accent
      ),
    [playerPalette, track?.accent, accent]
  );

  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const userScrolledUntilRef = useRef<number>(0);
  const programmaticScrollRef = useRef<boolean>(false);
  const lastAutoScrolledIdxRef = useRef<number>(-1);
  const durationRef = useRef<number>(track?.durationMs ?? 0);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuMount = useAnimatedMount(menuOpen, 200);

  durationRef.current = clock.durationMs || track?.durationMs || 0;

  // Escape exits menu, overlays, fullscreen, or mobile sheet
  useEffect(() => {
    if (!desktopFullscreen && !expanded && !menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        else if (tab !== 'art') setTab('art');
        else if (desktopFullscreen) setDesktopFullscreen(false);
        else if (expanded) onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [desktopFullscreen, expanded, menuOpen, tab, onClose]);

  // Close menu when clicking outside
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [menuOpen]);

  // Reset lyric offset when track changes
  useEffect(() => {
    setLyricOffsetMs(0);
    lastAutoScrolledIdxRef.current = -1;
    userScrolledUntilRef.current = 0;
    setManualScrollActive(false);
  }, [track?.id]);

  // Isolated clock for timestamps & lyrics (ProgressBar itself animates at 60fps via rAF)
  useEffect(() => {
    const syncClock = () => {
      const snap = audioEngine.getSnapshot();
      setClock({
        positionMs: snap.positionMs,
        durationMs: snap.durationMs || track?.durationMs || 0,
      });
    };
    syncClock();
    if (!isPlaying) return;

    const hasLiveLyrics = lyrics.length > 0 && (tab === 'lyrics' || tab === 'art');
    const intervalMs = hasLiveLyrics ? 120 : 500;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      syncClock();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [isPlaying, tab, lyrics.length, track?.id, track?.durationMs]);

  const getFraction = useCallback(
    () => audioEngine.getSmoothFraction(durationRef.current),
    []
  );

  const handleSeek = useCallback((fraction: number) => {
    const dur = durationRef.current;
    const targetMs = fraction * dur;
    audioEngine.seek(targetMs);
    setClock({ positionMs: targetMs, durationMs: dur });
  }, []);

  useEffect(() => {
    if (!track) {
      setLyrics([]);
      return;
    }
    if (track.lyrics && track.lyrics.length > 0) {
      setLyrics(track.lyrics);
      return;
    }
    let cancelled = false;
    setLoadingLyrics(true);
    fetchSyncedLyrics(track.title, track.artist, track.durationMs)
      .then((lines) => {
        if (!cancelled) setLyrics(lines);
      })
      .finally(() => {
        if (!cancelled) setLoadingLyrics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [track]);

  const { positionMs, durationMs } = clock;
  const displayPositionMs =
    scrubFraction !== null ? scrubFraction * durationMs : positionMs;

  const effectiveLyricsMs = Math.max(0, positionMs + lyricOffsetMs);
  const activeLineIdx = useMemo(() => {
    if (lyrics.length === 0) return -1;
    const exact = lyrics.findIndex(
      (line) => effectiveLyricsMs >= line.startMs && effectiveLyricsMs < line.endMs
    );
    if (exact >= 0) return exact;
    if (effectiveLyricsMs < lyrics[0].startMs) return -1;
    return lyrics.length - 1;
  }, [lyrics, effectiveLyricsMs]);

  const scrollActiveLyricIntoView = useCallback((idx: number, instant = false) => {
    const el = lineRefs.current[idx];
    if (!el) return;
    programmaticScrollRef.current = true;
    el.scrollIntoView({
      behavior: instant ? 'auto' : 'smooth',
      block: 'center',
    });
    window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, 450);
  }, []);

  useEffect(() => {
    if (tab !== 'lyrics' || activeLineIdx < 0) return;
    if (Date.now() < userScrolledUntilRef.current) return;
    if (lastAutoScrolledIdxRef.current !== activeLineIdx) {
      const firstJump = lastAutoScrolledIdxRef.current === -1;
      lastAutoScrolledIdxRef.current = activeLineIdx;
      scrollActiveLyricIntoView(activeLineIdx, firstJump);
    }
  }, [tab, activeLineIdx, scrollActiveLyricIntoView]);

  useEffect(() => {
    if (!manualScrollActive) return;
    const id = window.setTimeout(() => {
      setManualScrollActive(false);
      if (tab === 'lyrics' && activeLineIdx >= 0) {
        lastAutoScrolledIdxRef.current = activeLineIdx;
        scrollActiveLyricIntoView(activeLineIdx);
      }
    }, 4000);
    return () => window.clearTimeout(id);
  }, [manualScrollActive, tab, activeLineIdx, scrollActiveLyricIntoView]);

  const handleManualLyricsScroll = () => {
    if (programmaticScrollRef.current) return;
    userScrolledUntilRef.current = Date.now() + 4000;
    if (!manualScrollActive) setManualScrollActive(true);
  };

  const handleResyncLyrics = () => {
    userScrolledUntilRef.current = 0;
    setManualScrollActive(false);
    if (activeLineIdx >= 0) {
      lastAutoScrolledIdxRef.current = activeLineIdx;
      scrollActiveLyricIntoView(activeLineIdx);
    }
  };

  const progress = durationMs > 0 ? displayPositionMs / durationMs : 0;
  const fxActive = !isAudioFxNormal(fx);
  const isYouTube = Boolean(track?.youtubeVideoId);

  const wrapperClass = desktopFullscreen
    ? 'fixed inset-0 z-50 translate-y-0 opacity-100 pointer-events-auto transition-[transform,opacity] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]'
    : expanded
      ? 'fixed inset-0 z-40 translate-y-0 opacity-100 pointer-events-auto lg:static lg:inset-auto lg:w-[360px] lg:shrink-0 lg:h-full lg:z-20 transition-[transform,opacity] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]'
      : 'fixed inset-0 z-40 translate-y-full opacity-0 pointer-events-none lg:static lg:inset-auto lg:translate-y-0 lg:opacity-100 lg:pointer-events-auto lg:w-[360px] lg:shrink-0 lg:h-full lg:z-20 transition-[transform,opacity] duration-320 ease-[cubic-bezier(0.22,1,0.36,1)]';

  const centerWidthClass = desktopFullscreen ? 'max-w-[460px] mx-auto w-full' : 'w-full';

  return (
    <aside className={wrapperClass} aria-hidden={!expanded && !desktopFullscreen ? undefined : false}>
      <div
        className="h-full w-full flex flex-col relative overflow-hidden bg-[#10161a] transition-colors duration-500"
        style={{ color: playerText.text }}
      >
        {/* Atmospheric Soft Blurred Full-Bleed Album Art Background */}
        {/* Dynamic Emphasized Animated Gradient Background + Soft Blurred Artwork Layer */}
        <AmbientBackdrop
          enabled={ambientBackground}
          artworkUrl={track?.artworkUrl}
          primaryColor={track?.accent ?? accent}
          secondaryColor={track?.accentSecondary ?? '#6366f1'}
          themeMode={themeMode === 'light' ? 'dark' : themeMode}
          motion={backgroundMotion}
          emphasize
          onPaletteChange={setPlayerPalette}
          className="absolute inset-0 z-0"
        />
        {track && (
          <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
            <TrackArtwork
              track={track}
              isPlaying={isPlaying}
              size="xl"
              className={`w-full h-full scale-[1.18] blur-[22px] ${
                ambientBackground ? 'opacity-28 brightness-[0.65]' : 'brightness-[0.58] saturate-[1.05]'
              }`}
            />
            <div
              className="absolute inset-0"
              style={{
                background: ambientBackground
                  ? 'linear-gradient(to bottom, rgba(11,13,23,0.12) 0%, rgba(11,13,23,0.28) 54%, rgba(11,13,23,0.72) 92%, rgba(11,13,23,0.85) 100%)'
                  : 'linear-gradient(to bottom, rgba(16,22,26,0.22) 0%, rgba(16,22,26,0.45) 52%, rgba(16,22,26,0.92) 88%, #10161a 100%)',
              }}
            />
          </div>
        )}

        {/* Ultra-quiet floating dismiss / fullscreen buttons (no cluttered title bar) */}
        <div className="relative z-20 flex items-center justify-between px-4 pt-3 h-11 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (tab !== 'art') setTab('art');
              else if (desktopFullscreen) setDesktopFullscreen(false);
              else onClose();
            }}
            className={`${
              desktopFullscreen || tab !== 'art' ? '' : 'lg:hidden'
            } w-9 h-9 rounded-full flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer`}
            aria-label={tab !== 'art' ? 'Back to player' : 'Minimize player'}
          >
            <ChevronDown className="w-5 h-5" />
          </button>

          <div className="flex-1" />

          <button
            type="button"
            onClick={() => setDesktopFullscreen((v) => !v)}
            className="hidden lg:inline-flex w-9 h-9 rounded-full items-center justify-center text-white/55 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title={desktopFullscreen ? 'Exit Full Screen' : 'Full Screen Player'}
            aria-label={desktopFullscreen ? 'Exit Full Screen' : 'Full Screen Player'}
          >
            {desktopFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Persistent YouTube IFrame container — shown in Video mode, kept mounted offscreen otherwise */}
        <div
          className={
            tab === 'art' && isYouTube && showVideo
              ? `relative z-10 px-6 ${centerWidthClass}`
              : 'absolute w-px h-px opacity-0 pointer-events-none overflow-hidden -z-10'
          }
        >
          <div className="w-full aspect-video rounded-md overflow-hidden bg-black shadow-2xl">
            <div id="dial-yt-player" className="w-full h-full" />
          </div>
        </div>

        {/* Main Center Stage */}
        <div
          className={`relative z-10 flex-1 min-h-0 flex flex-col justify-center px-7 sm:px-8 overflow-hidden ${centerWidthClass}`}
        >
          {tab === 'art' && (
            <div key="tab-art" className="animate-tab-enter flex flex-col items-center justify-center gap-6 my-auto">
              {/* Centered Crisp Square Album Art with Pulsing AlbumArtGlow & Play/Pause Spring */}
              {!(isYouTube && showVideo) && (
                track ? (
                  <div
                    key={track.id}
                    className={`animate-fade-soft relative w-full max-w-[300px] sm:max-w-[325px] aspect-square flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isPlaying ? 'scale-100' : 'scale-[0.94]'
                    }`}
                  >
                    <AlbumArtGlow
                      enabled={ambientBackground}
                      artworkUrl={track.artworkUrl}
                      primaryColor={track.accent}
                      secondaryColor={track.accentSecondary}
                      isDark
                      motion={backgroundMotion}
                    />
                    <button
                      type="button"
                      onClick={() => setTab('lyrics')}
                      className="group relative z-10 w-full h-full rounded-[6px] overflow-hidden shadow-[0_18px_48px_rgba(0,0,0,0.45)] cursor-pointer focus-visible:outline-none transition-[transform,box-shadow] duration-300 active:scale-[0.985]"
                      title="Tap for synced lyrics"
                    >
                      <TrackArtwork
                        track={track}
                        isPlaying={isPlaying}
                        size="xl"
                        className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                      />
                    </button>
                  </div>
                ) : (
                  <div className="w-full max-w-[300px] aspect-square rounded-[4px] bg-white/[0.06] flex items-center justify-center text-xs text-white/45">
                    Pick a song to start listening
                  </div>
                )
              )}

              {/* Centered Title & Artist */}
              <div key={`meta-${track?.id ?? 'none'}`} className="animate-fade-soft w-full text-center px-2 space-y-1">
                <h2
                  className="text-[21px] sm:text-[23px] font-bold tracking-tight truncate leading-tight transition-colors duration-500"
                  style={{ color: playerText.text }}
                >
                  {track?.title ?? 'Nothing playing'}
                </h2>
                <p
                  className="text-[13.5px] sm:text-[14.5px] truncate transition-colors duration-500"
                  style={{ color: playerText.textMuted }}
                >
                  {track?.artist ?? 'Choose a song from your library'}
                </p>
              </div>

              {/* Inline Synced Lyrics Strip + Glowing Squiggle Progress Bar */}
              <div className="w-full space-y-1 pt-0.5">
                {track && activeLineIdx >= 0 && lyrics[activeLineIdx] && (
                  <button
                    key={`inline-line-${activeLineIdx}`}
                    type="button"
                    onClick={() => setTab('lyrics')}
                    className="animate-lyric-line w-full flex items-center gap-1 text-left cursor-pointer group px-0.5 pb-0.5 min-w-0 transition-opacity duration-200"
                    title="Open synced lyrics"
                  >
                    <span className="truncate text-[13.5px] sm:text-[14.5px] leading-snug font-medium">
                      {lyrics[activeLineIdx].words
                        ? lyrics[activeLineIdx].words!.map((word, wIdx) => {
                            const isCurrent =
                              effectiveLyricsMs >= word.startMs &&
                              effectiveLyricsMs < word.endMs;
                            const isPastWord = effectiveLyricsMs >= word.endMs;
                            return (
                              <span
                                key={`${activeLineIdx}-${wIdx}`}
                                className="inline-block origin-bottom mr-1 will-change-transform transition-[transform,color,opacity] duration-150 ease-[cubic-bezier(0.22,1.35,0.36,1)]"
                                style={
                                  isCurrent
                                    ? {
                                        color: playerText.textHeading,
                                        fontWeight: 700,
                                        transform: 'translate3d(0, -1.5px, 0) scale(1.06)',
                                        textShadow: `0 0 12px ${playerText.accentSoft}`,
                                      }
                                    : isPastWord
                                      ? {
                                          color: playerText.text,
                                          opacity: 0.88,
                                          transform: 'translate3d(0, 0, 0) scale(1)',
                                        }
                                      : {
                                          color: playerText.textMuted,
                                          opacity: 0.65,
                                          transform: 'translate3d(0, 0, 0) scale(1)',
                                        }
                                }
                              >
                                {word.text}
                              </span>
                            );
                          })
                        : (
                          <span className="font-semibold" style={{ color: playerText.text }}>
                            {lyrics[activeLineIdx].text}
                          </span>
                        )}
                    </span>
                    <ChevronRight
                      className="w-3.5 h-3.5 group-hover:translate-x-0.5 shrink-0 transition-all duration-200"
                      style={{ color: playerText.textMuted }}
                    />
                  </button>
                )}

                <ProgressBar
                  progress={progress}
                  getFraction={getFraction}
                  style="squiggle"
                  accent={accent}
                  isPlaying={isPlaying}
                  onSeek={handleSeek}
                  onScrub={setScrubFraction}
                />

                <div
                  className="flex items-center justify-between text-[11px] font-medium tabular-nums px-0.5 transition-colors duration-500"
                  style={{ color: playerText.textMuted }}
                >
                  <span>{formatTime(displayPositionMs)}</span>
                  {track && (
                    <span className="inline-flex items-center gap-1 text-[10.5px] opacity-85 truncate max-w-[160px]">
                      <Headphones className="w-3 h-3 shrink-0" />
                      <span className="truncate">{track.qualityLabel || 'High quality'}</span>
                    </span>
                  )}
                  <span>-{formatTime(Math.max(0, durationMs - displayPositionMs))}</span>
                </div>
              </div>

              {/* Exact 5-Control Transport Row: Heart · Prev · Round Play/Pause · Next · Infinity */}
              <div className="w-full flex items-center justify-between pt-2 pb-1 px-1">
                <button
                  type="button"
                  onClick={onToggleLike}
                  disabled={!track}
                  className="smooth-interactive w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/8 active:scale-90 cursor-pointer disabled:opacity-35"
                  aria-label={isLiked ? 'Unlike song' : 'Like song'}
                >
                  <Heart
                    key={isLiked ? 'liked' : 'unliked'}
                    className={`w-[22px] h-[22px] transition-colors duration-300 ${isLiked ? 'animate-heart-pop' : ''}`}
                    fill={isLiked ? playerText.accentSoft : 'none'}
                    style={{ color: isLiked ? playerText.accentSoft : playerText.textMuted }}
                    strokeWidth={1.9}
                  />
                </button>

                <button
                  type="button"
                  onClick={onPrev}
                  disabled={!track}
                  className="smooth-interactive w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/8 active:scale-90 cursor-pointer disabled:opacity-35"
                  style={{ color: playerText.text }}
                  aria-label="Previous track"
                >
                  <SkipBack className="w-[23px] h-[23px]" fill="currentColor" strokeWidth={1.5} />
                </button>

                <button
                  type="button"
                  onClick={onTogglePlay}
                  disabled={!track}
                  className="smooth-interactive w-[68px] h-[68px] rounded-full bg-[#242c33]/92 hover:bg-[#2f3941] hover:scale-[1.04] flex items-center justify-center shadow-[0_10px_28px_rgba(0,0,0,0.4)] active:scale-92 cursor-pointer disabled:opacity-40"
                  style={{ color: playerText.text }}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  <span key={isPlaying ? 'pause' : 'play'} className="animate-fade-soft flex items-center justify-center">
                    {isPlaying ? (
                      <Pause className="w-[26px] h-[26px]" fill="currentColor" strokeWidth={1} />
                    ) : (
                      <Play className="w-[26px] h-[26px] ml-0.5" fill="currentColor" strokeWidth={1} />
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onNext}
                  disabled={!track}
                  className="smooth-interactive w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/8 active:scale-90 cursor-pointer disabled:opacity-35"
                  style={{ color: playerText.text }}
                  aria-label="Next track"
                >
                  <SkipForward className="w-[23px] h-[23px]" fill="currentColor" strokeWidth={1.5} />
                </button>

                <button
                  type="button"
                  onClick={onCycleRepeat}
                  className="smooth-interactive relative w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/8 active:scale-90 cursor-pointer"
                  style={{
                    color: repeat !== 'off' ? playerText.textHeading : playerText.textMuted,
                  }}
                  title={
                    repeat === 'off'
                      ? 'Repeat off'
                      : repeat === 'all'
                        ? 'Repeat all'
                        : 'Repeat one'
                  }
                  aria-label="Toggle repeat"
                >
                  <InfinityIcon className="w-[23px] h-[23px]" strokeWidth={1.9} />
                  {repeat === 'one' && (
                    <span
                      className="animate-fade-soft absolute top-2 right-2 w-3.5 h-3.5 rounded-full text-[8px] font-bold flex items-center justify-center"
                      style={{
                        backgroundColor: playerText.accentSoft,
                        color: '#0c1018',
                      }}
                    >
                      1
                    </span>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Synced Word-by-Word Pop-Up Lyrics View */}
          {tab === 'lyrics' && (
            <div key="tab-lyrics" className="animate-tab-enter h-full flex flex-col min-h-0 py-2">
              <div className="flex items-center justify-between pb-2.5 shrink-0">
                <div className="min-w-0">
                  <div
                    className="text-sm font-bold truncate transition-colors duration-500"
                    style={{ color: playerText.text }}
                  >
                    {track?.title ?? 'Lyrics'}
                  </div>
                  <div
                    className="text-[11px] truncate transition-colors duration-500"
                    style={{ color: playerText.textMuted }}
                  >
                    {track?.artist}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {lyrics.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setLyricOffsetMs((o) => o - 500)}
                        className="p-1 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                        title="Delay lyrics -0.5s"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLyricOffsetMs(0)}
                        className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10.5px] tabular-nums cursor-pointer"
                        title="Reset lyric timing offset"
                      >
                        {lyricOffsetMs === 0
                          ? '0.0s'
                          : `${lyricOffsetMs > 0 ? '+' : ''}${(lyricOffsetMs / 1000).toFixed(1)}s`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLyricOffsetMs((o) => o + 500)}
                        className="p-1 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                        title="Advance lyrics +0.5s"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setTab('art')}
                    className="ml-1 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                    aria-label="Close lyrics"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {manualScrollActive && (
                <div className="flex justify-center pb-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleResyncLyrics}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold text-white cursor-pointer shadow"
                    style={{ backgroundColor: '#5d8ab0' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    Re-sync
                  </button>
                </div>
              )}

              <div
                ref={lyricsScrollRef}
                onScroll={handleManualLyricsScroll}
                onWheel={handleManualLyricsScroll}
                onTouchStart={handleManualLyricsScroll}
                className="flex-1 overflow-y-auto no-scrollbar py-6 space-y-5"
              >
                {loadingLyrics ? (
                  <div className="h-full flex items-center justify-center text-xs text-white/65">
                    Loading synced lyrics...
                  </div>
                ) : lyrics.length > 0 ? (
                  lyrics.map((line, idx) => {
                    const isActive = idx === activeLineIdx;
                    const isPast = activeLineIdx >= 0 && idx < activeLineIdx;
                    return (
                      <button
                        key={`${line.startMs}-${idx}`}
                        ref={(el) => {
                          lineRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => {
                          userScrolledUntilRef.current = 0;
                          setManualScrollActive(false);
                          lastAutoScrolledIdxRef.current = idx;
                          const targetMs = Math.max(0, line.startMs - lyricOffsetMs);
                          handleSeek(durationMs > 0 ? targetMs / durationMs : 0);
                          scrollActiveLyricIntoView(idx);
                        }}
                        className={`w-full text-center block transition-all duration-300 cursor-pointer leading-snug text-xl font-semibold ${
                          isActive
                            ? 'text-white opacity-100 scale-[1.03]'
                            : isPast
                              ? 'text-white opacity-45 hover:opacity-80'
                              : 'text-white opacity-30 hover:opacity-75'
                        }`}
                      >
                        {line.words && isActive
                          ? line.words.map((word, wIdx) => {
                              const isCurrent =
                                effectiveLyricsMs >= word.startMs &&
                                effectiveLyricsMs < word.endMs;
                              const isPastWord = effectiveLyricsMs >= word.endMs;
                              return (
                                <span
                                  key={wIdx}
                                  className="inline-block origin-bottom mx-1 will-change-transform transition-[transform,color,opacity] duration-200 ease-[cubic-bezier(0.22,1.4,0.36,1)]"
                                  style={
                                    isCurrent
                                      ? {
                                          color: playerText.textHeading,
                                          transform: 'translate3d(0, -4px, 0) scale(1.14)',
                                          textShadow: `0 2px 16px ${playerText.accentSoft}`,
                                          opacity: 1,
                                        }
                                      : isPastWord
                                        ? {
                                            color: playerText.text,
                                            transform: 'translate3d(0, -1px, 0) scale(1.02)',
                                            opacity: 0.96,
                                          }
                                        : {
                                            color: playerText.textMuted,
                                            transform: 'translate3d(0, 0, 0) scale(1)',
                                            opacity: 0.72,
                                          }
                                  }
                                >
                                  {word.text}
                                </span>
                              );
                            })
                          : line.text}
                      </button>
                    );
                  })
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center text-white/65 gap-2">
                    <AlignLeft className="w-8 h-8 opacity-40" />
                    <p className="text-sm font-medium">No synced lyrics found</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Queue View */}
          {tab === 'queue' && (
            <div key="tab-queue" className="animate-tab-enter h-full flex flex-col min-h-0 py-2">
              <div className="flex items-center justify-between gap-2 pb-3 shrink-0">
                <div className="text-sm font-bold text-white/95 truncate">
                  Up next ({queue.length})
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onClearQueue && queue.length > (track ? 1 : 0) && (
                    <button
                      type="button"
                      onClick={onClearQueue}
                      className="smooth-interactive inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-red-500/25 hover:text-red-200 text-[11px] font-semibold cursor-pointer"
                      title={track ? 'Clear upcoming tracks' : 'Clear queue'}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTab('art')}
                    className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                    aria-label="Close queue"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {queue.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-white/60 gap-2">
                  <ListMusic className="w-8 h-8 opacity-40" />
                  <p className="text-sm font-medium">Your queue is empty</p>
                  <p className="text-xs opacity-75">Play any song to fill your queue.</p>
                </div>
              ) : (
                <div
                  ref={queueListRef}
                  className="flex-1 overflow-y-auto no-scrollbar space-y-1 pr-0.5"
                >
                  {queue.map((item, idx) => {
                    const current = track?.id === item.id;
                    const isDragging = dragIdx === idx;
                    const isDragTarget =
                      dragIdx !== null && dragOverIdx === idx && dragIdx !== idx;
                    return (
                      <div
                        key={`${item.id}-${idx}`}
                        data-queue-index={idx}
                        className={`group flex items-center gap-1.5 px-1.5 py-1.5 rounded-xl transition-[background-color,transform,opacity,box-shadow] duration-150 ${
                          current ? 'bg-white/14' : 'hover:bg-white/8'
                        } ${isDragging ? 'opacity-50 scale-[0.98] bg-white/20' : ''} ${
                          isDragTarget
                            ? dragIdx < idx
                              ? 'shadow-[inset_0_-2px_0_0_rgba(255,255,255,0.85)]'
                              : 'shadow-[inset_0_2px_0_0_rgba(255,255,255,0.85)]'
                            : ''
                        }`}
                      >
                        {onReorderQueue && (
                          <button
                            type="button"
                            aria-label={`Drag to reorder ${item.title}`}
                            title="Drag to reorder"
                            className="w-6 h-8 flex items-center justify-center text-white/40 hover:text-white/85 cursor-grab active:cursor-grabbing touch-none shrink-0"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              e.currentTarget.setPointerCapture(e.pointerId);
                              setDragIdx(idx);
                              setDragOverIdx(idx);
                            }}
                            onPointerMove={(e) => {
                              if (dragIdx === null) return;
                              const el = document.elementFromPoint(e.clientX, e.clientY);
                              const row = el?.closest('[data-queue-index]');
                              if (!row) return;
                              const nextOver = Number(row.getAttribute('data-queue-index'));
                              if (Number.isFinite(nextOver) && nextOver !== dragOverIdx) {
                                setDragOverIdx(nextOver);
                              }
                            }}
                            onPointerUp={(e) => {
                              if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                                e.currentTarget.releasePointerCapture(e.pointerId);
                              }
                              if (dragIdx !== null && dragOverIdx !== null && dragIdx !== dragOverIdx) {
                                onReorderQueue(dragIdx, dragOverIdx);
                              }
                              setDragIdx(null);
                              setDragOverIdx(null);
                            }}
                            onPointerCancel={() => {
                              setDragIdx(null);
                              setDragOverIdx(null);
                            }}
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectTrack(item)}
                          className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          <TrackArtwork
                            track={item}
                            isPlaying={current && isPlaying}
                            size="sm"
                            className="w-9 h-9 rounded-md shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div
                              className="text-[13.5px] font-semibold truncate transition-colors duration-300"
                              style={{ color: current ? playerText.textHeading : playerText.text }}
                            >
                              {item.title}
                            </div>
                            <div
                              className="text-[11.5px] truncate transition-colors duration-300"
                              style={{ color: playerText.textMuted }}
                            >
                              {item.artist}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          {onReorderQueue && (
                            <div className="hidden sm:flex flex-col">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onReorderQueue(idx, idx - 1);
                                }}
                                aria-label={`Move ${item.title} up`}
                                className="w-5 h-4 flex items-center justify-center rounded text-white/45 hover:text-white hover:bg-white/10 disabled:opacity-20 cursor-pointer"
                              >
                                <ChevronUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === queue.length - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onReorderQueue(idx, idx + 1);
                                }}
                                aria-label={`Move ${item.title} down`}
                                className="w-5 h-4 flex items-center justify-center rounded text-white/45 hover:text-white hover:bg-white/10 disabled:opacity-20 cursor-pointer"
                              >
                                <ChevronDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          <span
                            className="text-[10.5px] tabular-nums w-8 text-right transition-colors duration-300 hidden xs:inline sm:inline"
                            style={{ color: playerText.textMuted }}
                          >
                            {formatTime(item.durationMs)}
                          </span>
                          {onRemoveFromQueue && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveFromQueue(idx);
                              }}
                              aria-label={`Remove ${item.title} from queue`}
                              title="Remove from queue"
                              className="w-7 h-7 rounded-full flex items-center justify-center text-white/45 hover:text-red-300 hover:bg-red-500/15 transition-colors cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Minimal Dark Slate Bottom Dock Bar (Queue centered · More dots right) */}
        <div
          ref={menuRef}
          className="relative z-20 h-[56px] shrink-0 bg-[#192026]/95 border-t border-white/[0.04] flex items-center justify-between px-5"
        >
          {/* Floating More Popover Menu */}
          {menuMount.shouldRender && (
            <div
              className={`absolute bottom-[64px] right-4 w-56 rounded-2xl bg-[#1d252c]/95 backdrop-blur-md border border-white/10 shadow-2xl p-2 space-y-1 text-[13px] z-30 origin-bottom-right transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                menuMount.visible
                  ? 'opacity-100 scale-100 translate-y-0'
                  : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setTab(tab === 'lyrics' ? 'art' : 'lyrics');
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
              >
                <AlignLeft className="w-4 h-4 text-white/75" />
                <span>{tab === 'lyrics' ? 'Show player' : 'Synced lyrics'}</span>
              </button>

              {isYouTube && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('art');
                    setShowVideo((v) => !v);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
                >
                  <Tv className="w-4 h-4 text-white/75" />
                  <span>{showVideo ? 'Show album art' : 'Show music video'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onToggleShuffle();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <Shuffle className="w-4 h-4 text-white/75" />
                  <span>Shuffle</span>
                </span>
                <span className="text-[11px] text-white/55">{shuffle ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenEffects();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-white/75" />
                  <span>Audio effects</span>
                </span>
                {fxActive && <span className="w-2 h-2 rounded-full bg-[#5d8ab0]" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenEq();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
              >
                <Sliders className="w-4 h-4 text-white/75" />
                <span>Equalizer</span>
              </button>

              <div className="flex items-center gap-2.5 px-3 py-2 border-t border-white/10 mt-1 pt-2.5">
                <button
                  type="button"
                  onClick={() => onChangeVolume(volume > 0 ? 0 : 0.85)}
                  className="text-white/70 hover:text-white cursor-pointer"
                  aria-label={volume > 0 ? 'Mute' : 'Unmute'}
                >
                  {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="flex-1 dial-slider"
                  style={{
                    background: `linear-gradient(to right, #cfd5da ${volume * 100}%, rgba(255,255,255,0.2) ${volume * 100}%)`,
                    height: '4px',
                    borderRadius: '9999px',
                  }}
                />
              </div>
            </div>
          )}

          {/* Left spacer for exact centering */}
          <div className="w-9" />

          {/* Centered Queue Icon */}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setTab(tab === 'queue' ? 'art' : 'queue');
            }}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              tab === 'queue' ? 'text-white' : 'text-white/60 hover:text-white'
            }`}
            title="Queue"
            aria-label="Queue"
          >
            <ListMusic className="w-[20px] h-[20px]" strokeWidth={1.8} />
          </button>

          {/* Right More Menu Dots */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              menuOpen ? 'text-white bg-white/10' : 'text-white/65 hover:text-white'
            }`}
            title="More options"
            aria-label="More options"
          >
            <MoreHorizontal className="w-[20px] h-[20px]" strokeWidth={2} />
          </button>
        </div>
      </div>
    </aside>
  );
});

NowPlayingSheet.displayName = 'NowPlayingSheet';
