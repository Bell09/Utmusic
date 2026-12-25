import React, { useMemo, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Dices,
  Heart,
  Pause,
  Pin,
  Play,
} from 'lucide-react';
import {
  formatTime,
  type AppStyle,
  type DialTileStyle,
  type Playlist,
  type ThemeMode,
  type Track,
} from '../types/music';
import { ApiWarningBanner } from './ApiWarningBanner';
import { Artwork, TrackArtwork } from './ArtworkCard';

interface HomeViewProps {
  tracks: Track[];
  quickPickTracks: Track[];
  trendingTracks: Track[];
  playlists: Playlist[];
  subscribedArtists: Array<{ id: string; name: string; artworkUrl?: string }>;
  speedDialIds: string[];
  likedIds: string[];
  hiddenArtists: string[];
  currentTrack: Track | null;
  isPlaying: boolean;
  isLoading: boolean;
  loadError: string | null;
  accent: string;
  appStyle: AppStyle;
  themeMode: ThemeMode;
  dialTileStyle: DialTileStyle;
  dialColumns: 3 | 4;
  onRetryLoad: () => void;
  onReconnect: () => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
  onPlayPlaylist: (playlist: Playlist) => void;
  onTogglePin: (trackId: string) => void;
  onToggleLike: (trackId: string) => void;
  onFeelingLucky: () => void;
}

export const HomeView: React.FC<HomeViewProps> = React.memo(
  ({
    tracks,
    quickPickTracks,
    trendingTracks,
    playlists,
    speedDialIds,
    likedIds,
    hiddenArtists,
    currentTrack,
    isPlaying,
    isLoading,
    loadError,
    accent,
    dialTileStyle,
    onRetryLoad,
    onReconnect,
    onPlayTrack,
    onOpenPlaylist,
    onPlayPlaylist,
    onTogglePin,
    onToggleLike,
    onFeelingLucky,
  }) => {
    const quickPicksRef = useRef<HTMLDivElement | null>(null);
    const trendingRef = useRef<HTMLDivElement | null>(null);

    const visibleTracks = useMemo(
      () => tracks.filter((t) => !hiddenArtists.includes(t.artist)),
      [tracks, hiddenArtists]
    );

    const visibleQuickPicks = useMemo(
      () => quickPickTracks.filter((t) => !hiddenArtists.includes(t.artist)),
      [quickPickTracks, hiddenArtists]
    );

    const visibleTrending = useMemo(
      () => trendingTracks.filter((t) => !hiddenArtists.includes(t.artist)),
      [trendingTracks, hiddenArtists]
    );

    const scrollShelf = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
      const el = ref.current;
      if (!el) return;
      el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.75), behavior: 'smooth' });
    };

    // 3x3 Speed Dial grid = 9 slots total (8 track tiles + 1 Shuffle mix tile)
    const dialTracks = useMemo(() => {
      const targetCount = 8;
      const pinned = speedDialIds
        .map((id) => visibleTracks.find((t) => t.id === id))
        .filter((t): t is Track => Boolean(t));

      if (pinned.length >= targetCount) {
        return pinned.slice(0, targetCount);
      }
      const pinnedSet = new Set(pinned.map((t) => t.id));
      const fill = visibleTracks.filter((t) => !pinnedSet.has(t.id));
      return [...pinned, ...fill].slice(0, targetCount);
    }, [speedDialIds, visibleTracks]);

    const tileRadius =
      dialTileStyle === 'none'
        ? 'rounded-none'
        : dialTileStyle === 'glass'
          ? 'rounded-2xl'
          : 'rounded-lg';

    return (
      <div className="px-2.5 sm:px-5 pt-3 pb-44 lg:pb-16 space-y-4 sm:space-y-5 max-w-6xl mx-auto">
        {/* Minimal Right-Aligned Home Header */}
        <header className="text-right">
          <h1 className="font-title font-extrabold text-[34px] sm:text-[42px] tracking-tight leading-none">
            Home
          </h1>
        </header>

        {loadError && (
          <ApiWarningBanner
            message={loadError}
            accent={accent}
            onReconnect={onReconnect}
            onRetry={onRetryLoad}
          />
        )}

        {/* Speed Dial — Clean Section Heading + 3x3 Grid */}
        <section className="space-y-2">
          <h2 className="font-title font-extrabold text-[16px] sm:text-[17px] tracking-tight text-[var(--text-heading)] transition-colors duration-500">
            Speed dial
          </h2>

          {isLoading && visibleTracks.length === 0 ? (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {Array.from({ length: 9 }).map((_, i) => (
                <div
                  key={i}
                  className={`aspect-square ${tileRadius} bg-current/[0.07] animate-pulse`}
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {dialTracks.map((track) => {
                    const active = currentTrack?.id === track.id;
                    const pinned = speedDialIds.includes(track.id);
                    return (
                      <div
                        key={track.id}
                        onClick={() => onPlayTrack(track, visibleTracks)}
                        className={`group relative aspect-square overflow-hidden cursor-pointer ${tileRadius} bg-current/[0.05] transition-[transform,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97]`}
                        style={
                          active
                            ? { boxShadow: `inset 0 0 0 2px ${accent}` }
                            : undefined
                        }
                      >
                        <div className="absolute inset-0 transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]">
                          <TrackArtwork
                            track={track}
                            isPlaying={active && isPlaying}
                            size="lg"
                            className="w-full h-full"
                          />
                        </div>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent transition-opacity duration-250" />

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePin(track.id);
                          }}
                          className="smooth-interactive absolute top-1 right-1 w-6 h-6 rounded-md bg-black/45 text-white/75 hover:text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                          title={pinned ? 'Unpin' : 'Pin'}
                          aria-label={pinned ? 'Unpin from Speed Dial' : 'Pin to Speed Dial'}
                        >
                          <Pin className="w-3 h-3" fill={pinned ? '#ffffff' : 'none'} />
                        </button>

                        <div className="absolute bottom-0 inset-x-0 p-1.5 sm:p-2 flex items-end justify-between gap-1.5">
                          <div className="min-w-0 text-white">
                            <div className="text-[11px] sm:text-[12px] font-bold truncate leading-tight transition-colors duration-200">
                              {track.title}
                            </div>
                            <div className="text-[10px] sm:text-[10.5px] text-white/75 truncate leading-tight mt-0.5">
                              {track.artist}
                            </div>
                          </div>
                          {active && (
                            <span
                              className="animate-fade-soft w-5 h-5 rounded flex items-center justify-center shrink-0"
                              style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
                            >
                              {isPlaying ? (
                                <Pause className="w-2.5 h-2.5" fill="currentColor" />
                              ) : (
                                <Play className="w-2.5 h-2.5 ml-0.5" fill="currentColor" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {visibleTracks.length > 0 && (
                    <button
                      type="button"
                      onClick={onFeelingLucky}
                      className={`smooth-interactive aspect-square ${tileRadius} p-2 flex flex-col items-center justify-center gap-1.5 text-white cursor-pointer hover:opacity-92 hover:scale-[1.015]`}
                      style={{
                        background: `linear-gradient(145deg, ${accent} 0%, #241029 100%)`,
                      }}
                    >
                      <Dices className="w-6 h-6 sm:w-7 sm:h-7 transition-transform duration-300 group-hover:rotate-12" />
                      <span className="font-title text-[11px] sm:text-xs font-extrabold leading-tight text-center">
                        Shuffle mix
                      </span>
                    </button>
                  )}
                </div>
          )}
        </section>

        {/* Your Playlists — Dense YouTube Music Shelf */}
        {playlists.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-title font-extrabold text-[16px] sm:text-[17px] tracking-tight text-[var(--text-heading)] transition-colors duration-500">
              Your playlists
            </h2>
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
              {playlists.map((pl) => (
                <div
                  key={pl.id}
                  onClick={() => onOpenPlaylist(pl)}
                  className="group w-[114px] sm:w-[132px] shrink-0 flex flex-col gap-1.5 cursor-pointer transition-transform duration-200 active:scale-[0.97]"
                >
                  <div className="relative aspect-square w-full rounded-md overflow-hidden bg-current/[0.05]">
                    <div className="absolute inset-0 transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]">
                      <Artwork
                        gradient={`linear-gradient(135deg, ${pl.accent}, ${pl.accentSecondary})`}
                        accent={pl.accent}
                        artworkUrl={pl.artworkUrl}
                        title={pl.name}
                        size="md"
                        className="w-full h-full"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayPlaylist(pl);
                      }}
                      className="smooth-interactive absolute bottom-1.5 right-1.5 w-7 h-7 rounded-md text-white flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 cursor-pointer shadow-md"
                      style={{ backgroundColor: pl.accent }}
                      title="Play playlist"
                      aria-label={`Play ${pl.name}`}
                    >
                      <Play className="w-3 h-3 ml-0.5" fill="currentColor" />
                    </button>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold truncate leading-tight">{pl.name}</div>
                    <div className="text-[10.5px] text-[var(--text-muted)] truncate tabular-nums mt-0.5">
                      {typeof pl.itemCount === 'number'
                        ? `${pl.itemCount} ${pl.itemCount === 1 ? 'track' : 'tracks'}`
                        : pl.source === 'youtube'
                          ? 'YouTube Music'
                          : `${pl.trackIds.length} songs`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quick Picks — Dense 4-Row Horizontal Columns (Real YouTube Music Style) */}
        <section className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title font-extrabold text-[16px] sm:text-[17px] tracking-tight text-[var(--text-heading)] transition-colors duration-500">
              Quick picks
            </h2>
            {visibleQuickPicks.length > 4 && (
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollShelf(quickPicksRef, -1)}
                  className="w-7 h-7 rounded-md hover:bg-current/[0.08] flex items-center justify-center transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label="Scroll Quick Picks left"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollShelf(quickPicksRef, 1)}
                  className="w-7 h-7 rounded-md hover:bg-current/[0.08] flex items-center justify-center transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label="Scroll Quick Picks right"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {visibleQuickPicks.length === 0 && !isLoading ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              No quick picks match this mood yet.
            </div>
          ) : (
            <div
              ref={quickPicksRef}
              className="grid grid-flow-col grid-rows-4 auto-cols-[88%] sm:auto-cols-[296px] gap-x-3 gap-y-0.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-0.5"
            >
              {visibleQuickPicks.map((track) => {
                const active = currentTrack?.id === track.id;
                const liked = likedIds.includes(track.id);
                return (
                  <div
                    key={track.id}
                    onClick={() => onPlayTrack(track, visibleQuickPicks)}
                    className={`group snap-start rounded-md px-1.5 py-1 flex items-center gap-2.5 transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] cursor-pointer ${
                      active ? 'bg-current/[0.08]' : 'hover:bg-current/[0.05]'
                    }`}
                  >
                    <TrackArtwork
                      track={track}
                      isPlaying={active && isPlaying}
                      size="sm"
                      className="w-10 h-10 rounded-[4px] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div
                        className="text-[12.5px] font-semibold truncate leading-tight transition-colors duration-200"
                        style={active ? { color: accent } : undefined}
                      >
                        {track.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5 leading-tight">
                        {track.artist}
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{formatTime(track.durationMs)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLike(track.id);
                      }}
                      className="smooth-interactive w-7 h-7 rounded-full hover:bg-current/10 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="Like track"
                    >
                      <Heart
                        key={liked ? 'liked' : 'unliked'}
                        className={`w-3.5 h-3.5 transition-colors duration-200 ${liked ? 'animate-heart-pop' : ''}`}
                        fill={liked ? accent : 'none'}
                        style={{ color: liked ? accent : 'var(--text-muted)' }}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Trending — Dense Horizontal Cover Shelf */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title font-extrabold text-[16px] sm:text-[17px] tracking-tight text-[var(--text-heading)] transition-colors duration-500">
              Trending
            </h2>
            {visibleTrending.length > 2 && (
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollShelf(trendingRef, -1)}
                  className="w-7 h-7 rounded-md hover:bg-current/[0.08] flex items-center justify-center transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label="Scroll Trending left"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollShelf(trendingRef, 1)}
                  className="w-7 h-7 rounded-md hover:bg-current/[0.08] flex items-center justify-center transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label="Scroll Trending right"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {visibleTrending.length === 0 && !isLoading ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              No trending tracks match this mood right now.
            </div>
          ) : (
            <div
              ref={trendingRef}
              className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-0.5"
            >
              {visibleTrending.map((track, idx) => {
                const active = currentTrack?.id === track.id;
                const liked = likedIds.includes(track.id);
                return (
                  <div
                    key={track.id}
                    onClick={() => onPlayTrack(track, visibleTrending)}
                    className="group w-[114px] sm:w-[132px] shrink-0 snap-start flex flex-col gap-1.5 cursor-pointer transition-transform duration-200 active:scale-[0.97]"
                  >
                    <div className="relative aspect-square w-full rounded-md overflow-hidden bg-current/[0.05]">
                      <div className="absolute inset-0 transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]">
                        <TrackArtwork
                          track={track}
                          isPlaying={active && isPlaying}
                          size="md"
                          className="w-full h-full"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLike(track.id);
                        }}
                        className="smooth-interactive absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer"
                        aria-label="Like trending track"
                      >
                        <Heart
                          key={liked ? 'liked' : 'unliked'}
                          className={`w-3 h-3 transition-colors duration-200 ${liked ? 'animate-heart-pop' : ''}`}
                          fill={liked ? accent : 'none'}
                          style={{ color: liked ? accent : '#ffffff' }}
                        />
                      </button>
                      <span
                        className={`absolute bottom-1.5 right-1.5 w-7 h-7 rounded-md flex items-center justify-center transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-md ${
                          active
                            ? 'opacity-100 translate-y-0 scale-100'
                            : 'opacity-0 translate-y-1 scale-95 group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100'
                        }`}
                        style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
                      >
                        {active && isPlaying ? (
                          <Pause className="w-3 h-3" fill="currentColor" />
                        ) : (
                          <Play className="w-3 h-3 ml-0.5" fill="currentColor" />
                        )}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-[12px] font-semibold truncate leading-tight"
                        style={active ? { color: accent } : undefined}
                      >
                        {track.title}
                      </div>
                      <div className="text-[10.5px] text-[var(--text-muted)] truncate mt-0.5 tabular-nums leading-tight">
                        #{idx + 1}
                        <span aria-hidden="true"> · </span>
                        {track.artist}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }
);

HomeView.displayName = 'HomeView';
