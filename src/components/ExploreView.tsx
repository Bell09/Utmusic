import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, Pause, Play, User } from 'lucide-react';
import { MOODS } from '../data/catalog';
import { formatTime, type MoodId, type Track } from '../types/music';
import { TrackArtwork } from './ArtworkCard';

interface ExploreViewProps {
  tracks: Track[];
  trendingTracks: Track[];
  subscribedArtists: Array<{ id: string; name: string; artworkUrl?: string }>;
  likedIds: string[];
  hiddenArtists: string[];
  currentTrack: Track | null;
  isPlaying: boolean;
  accent: string;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onToggleLike: (trackId: string) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = React.memo(
  ({
    tracks,
    trendingTracks,
    subscribedArtists,
    likedIds,
    hiddenArtists,
    currentTrack,
    isPlaying,
    accent,
    onPlayTrack,
    onToggleLike,
  }) => {
    const [selectedMood, setSelectedMood] = useState<MoodId>('all');
    const newReleasesRef = useRef<HTMLDivElement | null>(null);

    const browseMoods = useMemo(
      () => MOODS.filter((m) => m.id !== 'all' && m.id !== 'autoplay'),
      []
    );

    const visibleTracks = useMemo(
      () =>
        tracks.filter(
          (t) =>
            !hiddenArtists.includes(t.artist) &&
            (selectedMood === 'all' || t.moods.includes(selectedMood))
        ),
      [tracks, hiddenArtists, selectedMood]
    );

    const chartTracks = useMemo(() => {
      const pool = trendingTracks.length > 0 ? trendingTracks : tracks;
      return pool
        .filter(
          (t) =>
            !hiddenArtists.includes(t.artist) &&
            (selectedMood === 'all' || t.moods.includes(selectedMood))
        )
        .slice(0, 12);
    }, [trendingTracks, tracks, hiddenArtists, selectedMood]);

    const newReleases = useMemo(() => {
      const sorted = [...visibleTracks].sort((a, b) => (b.year || 0) - (a.year || 0));
      return sorted.slice(0, 14);
    }, [visibleTracks]);

    const featuredArtists = useMemo(() => {
      const map = new Map<
        string,
        { artist: string; tracks: Track[]; artworkUrl?: string; gradient: string }
      >();
      visibleTracks.forEach((t) => {
        const existing = map.get(t.artist);
        if (existing) {
          existing.tracks.push(t);
        } else {
          map.set(t.artist, {
            artist: t.artist,
            tracks: [t],
            artworkUrl: t.artworkUrl,
            gradient: t.coverGradient,
          });
        }
      });
      subscribedArtists.forEach((sub) => {
        if (!map.has(sub.name)) {
          map.set(sub.name, {
            artist: sub.name,
            tracks: [],
            artworkUrl: sub.artworkUrl,
            gradient: `linear-gradient(135deg, ${accent}, #312e81)`,
          });
        }
      });
      return Array.from(map.values()).slice(0, 12);
    }, [visibleTracks, subscribedArtists, accent]);

    const scrollShelf = (dir: -1 | 1) => {
      const el = newReleasesRef.current;
      if (!el) return;
      el.scrollBy({ left: dir * Math.max(260, el.clientWidth * 0.72), behavior: 'smooth' });
    };

    return (
      <div className="px-2.5 sm:px-5 pt-3 pb-44 lg:pb-16 space-y-5 max-w-6xl mx-auto">
        {/* Big Right-Aligned Page Title matching Home */}
        <header className="text-right">
          <h1 className="font-title font-extrabold text-[34px] sm:text-[42px] tracking-tight leading-none">
            Explore
          </h1>
        </header>

        {/* Moods & Genres Browse Tiles */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title font-extrabold text-[16px] sm:text-[17px] tracking-tight text-[var(--text-heading)] transition-colors duration-500">
              Moods &amp; genres
            </h2>
            {selectedMood !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedMood('all')}
                className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer transition-colors"
              >
                Clear filter
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {browseMoods.map((mood) => {
              const active = selectedMood === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => setSelectedMood(active ? 'all' : mood.id)}
                  className={`smooth-interactive relative h-12 rounded-lg overflow-hidden text-left px-3 flex items-center cursor-pointer transition-colors duration-300 ${
                    active ? '' : 'bg-current/[0.06] hover:bg-current/[0.11]'
                  }`}
                  style={{
                    backgroundColor: active ? `${mood.color}38` : undefined,
                    borderLeft: `4px solid ${mood.color}`,
                  }}
                >
                  <span className="text-[13px] font-semibold truncate">{mood.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* New & Rising Releases Shelf */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title font-extrabold text-[16px] sm:text-[17px] tracking-tight text-[var(--text-heading)] transition-colors duration-500">
              New releases
            </h2>
            {newReleases.length > 3 && (
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollShelf(-1)}
                  className="w-7 h-7 rounded-md hover:bg-current/[0.08] flex items-center justify-center transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label="Scroll New releases left"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollShelf(1)}
                  className="w-7 h-7 rounded-md hover:bg-current/[0.08] flex items-center justify-center transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label="Scroll New releases right"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {newReleases.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              No releases match this mood right now.
            </div>
          ) : (
            <div
              key={`releases-${selectedMood}`}
              ref={newReleasesRef}
              className="animate-tab-enter flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-0.5"
            >
              {newReleases.map((track) => {
                const active = currentTrack?.id === track.id;
                const liked = likedIds.includes(track.id);
                return (
                  <div
                    key={track.id}
                    onClick={() => onPlayTrack(track, newReleases)}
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
                        aria-label="Like track"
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
                      <div className="text-[10.5px] text-[var(--text-muted)] truncate mt-0.5 leading-tight">
                        {track.artist}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Top Charts Dense Ranked List */}
        <section className="space-y-1.5">
          <h2 className="font-title font-extrabold text-[16px] sm:text-[17px] tracking-tight text-[var(--text-heading)] transition-colors duration-500">
            Top charts
          </h2>
          {chartTracks.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              No chart tracks match this mood yet.
            </div>
          ) : (
            <div key={`charts-${selectedMood}`} className="animate-tab-enter divide-y divide-current/[0.06]">
              {chartTracks.map((track, idx) => {
                const active = currentTrack?.id === track.id;
                const liked = likedIds.includes(track.id);
                return (
                  <div
                    key={track.id}
                    onClick={() => onPlayTrack(track, chartTracks)}
                    className={`flex items-center gap-2.5 px-1.5 py-1.5 rounded-md transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] cursor-pointer ${
                      active ? 'bg-current/[0.08]' : 'hover:bg-current/[0.05]'
                    }`}
                  >
                    <span className="w-5 text-center text-[11.5px] font-semibold tabular-nums text-[var(--text-muted)] shrink-0">
                      {idx + 1}
                    </span>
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
                      className="smooth-interactive w-8 h-8 rounded-full hover:bg-current/10 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label={liked ? 'Unlike track' : 'Like track'}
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

        {/* Featured Artists Horizontal Row */}
        {featuredArtists.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="font-title font-extrabold text-[16px] sm:text-[17px] tracking-tight text-[var(--text-heading)] transition-colors duration-500">
              Artists to discover
            </h2>
            <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
              {featuredArtists.map((group) => {
                const playable = group.tracks.length > 0;
                return (
                  <button
                    key={group.artist}
                    type="button"
                    disabled={!playable}
                    onClick={() => playable && onPlayTrack(group.tracks[0], group.tracks)}
                    className={`group w-[88px] sm:w-[98px] shrink-0 flex flex-col items-center gap-1.5 text-center ${
                      playable ? 'cursor-pointer' : 'opacity-70 cursor-default'
                    }`}
                  >
                    <div
                      className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-full overflow-hidden flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.04]"
                      style={{ background: group.gradient }}
                    >
                      {group.artworkUrl ? (
                        <img
                          src={group.artworkUrl}
                          alt={group.artist}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-7 h-7 text-white/90" />
                      )}
                    </div>
                    <span className="text-[11.5px] font-semibold truncate w-full leading-tight">
                      {group.artist}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }
);

ExploreView.displayName = 'ExploreView';
