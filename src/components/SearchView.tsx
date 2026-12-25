import React, { useEffect, useState } from 'react';
import { Clock, Loader2, Play, Search, X } from 'lucide-react';
import { searchAudiusTracks, searchItunesTracks, searchYouTubeMusic } from '../data/musicApi';
import {
  formatTime,
  type AppStyle,
  type Playlist,
  type ThemeMode,
  type Track,
} from '../types/music';
import { surfaceClasses } from '../store/storage';
import { Artwork, TrackArtwork } from './ArtworkCard';

interface SearchViewProps {
  accessToken: string | null;
  playlists: Playlist[];
  searchHistory: string[];
  currentTrack: Track | null;
  isPlaying: boolean;
  accent: string;
  appStyle: AppStyle;
  themeMode: ThemeMode;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onPlayPlaylist: (playlist: Playlist) => void;
  onAddHistory: (query: string) => void;
  onClearHistory: () => void;
  onUnauthorized: () => void;
}

export const SearchView: React.FC<SearchViewProps> = ({
  accessToken,
  playlists,
  searchHistory,
  currentTrack,
  isPlaying,
  accent,
  appStyle,
  themeMode,
  onPlayTrack,
  onPlayPlaylist,
  onAddHistory,
  onClearHistory,
  onUnauthorized,
}) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [ytResults, setYtResults] = useState<Track[]>([]);
  const [audiusResults, setAudiusResults] = useState<Track[]>([]);
  const [itunesResults, setItunesResults] = useState<Track[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const surface = surfaceClasses(appStyle, themeMode);
  const q = query.trim();

  const runSearch = async (term: string) => {
    const clean = term.trim();
    if (!clean) {
      setYtResults([]);
      setAudiusResults([]);
      setItunesResults([]);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    onAddHistory(clean);

    try {
      const [yt, aud, itn] = await Promise.all([
        accessToken
          ? searchYouTubeMusic(clean, accessToken).catch((err) => {
              if (err?.name === 'UnauthorizedError') {
                onUnauthorized();
              }
              return [] as Track[];
            })
          : Promise.resolve([] as Track[]),
        searchAudiusTracks(clean).catch(() => [] as Track[]),
        searchItunesTracks(clean).catch(() => [] as Track[]),
      ]);
      setYtResults(yt);
      setAudiusResults(aud);
      setItunesResults(itn);
    } catch {
      setErrorMsg('Search failed. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!q) {
      setYtResults([]);
      setAudiusResults([]);
      setItunesResults([]);
    }
  }, [q]);

  const matchingPlaylists = q
    ? playlists.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
    : [];

  return (
    <div className="px-4 sm:px-7 pt-6 pb-40 lg:pb-12 space-y-6 max-w-5xl mx-auto">
      <h1 className="font-title font-extrabold text-[34px] sm:text-[42px] tracking-tight leading-none text-right">
        Search
      </h1>

      {/* ViMusic Clean Tonal Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
        className="flex items-center gap-3 px-4 h-12 rounded-xl bg-current/[0.06] border border-transparent focus-within:border-current/15 focus-within:bg-current/[0.09] transition-all duration-250"
      >
        <Search className="w-[18px] h-[18px] text-[var(--text-muted)] shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search songs, artists, albums..."
          className="flex-1 bg-transparent outline-none text-[14px]"
          style={{ caretColor: accent }}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="smooth-interactive p-1.5 rounded-lg hover:bg-current/10 cursor-pointer"
          >
            <X className="w-4 h-4 text-[var(--text-muted)]" />
          </button>
        )}
        <button
          type="submit"
          disabled={!q || loading}
          className="smooth-interactive px-3.5 h-8 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40"
          style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      {/* Recent Searches */}
      {!q && (
        <div className="animate-tab-enter space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Recent &amp; suggestions
            </span>
            {searchHistory.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="divide-y divide-current/[0.06]">
            {(searchHistory.length > 0
              ? searchHistory
              : ['Daft Punk', 'The Weeknd', 'Lo-Fi Beats', 'Synthwave', 'Tame Impala']
            ).map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  void runSearch(term);
                }}
                className="w-full flex items-center gap-3 py-3 px-1 text-left text-[13.5px] font-medium hover:bg-current/[0.04] rounded-lg transition-colors cursor-pointer"
              >
                <Clock className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span>{term}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-12 gap-2 text-sm text-[var(--text-muted)]">
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: accent }} />
          <span>Searching YouTube Music &amp; audio catalogs...</span>
        </div>
      )}

      {errorMsg && (
        <div
          className={`rounded-2xl bg-red-500/15 border border-red-500/25 p-4 text-xs ${
            themeMode === 'light' ? 'text-red-700' : 'text-red-200'
          }`}
        >
          {errorMsg}
        </div>
      )}

      {!loading && q && (
        <div className="animate-tab-enter space-y-6">
          {ytResults.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title font-extrabold text-base text-[var(--text-heading)] transition-colors duration-500">
                  YouTube Music
                </h2>
                <span className="text-[11px] text-[var(--text-muted)]">Full video &amp; audio</span>
              </div>
              <div className={`divide-y divide-current/[0.06]`}>
                {ytResults.map((track) => {
                  const active = currentTrack?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      onClick={() => onPlayTrack(track, ytResults)}
                      className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-current/6 cursor-pointer"
                    >
                      <TrackArtwork
                        track={track}
                        isPlaying={active && isPlaying}
                        size="sm"
                        className="w-11 h-11 rounded-xl"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate" style={active ? { color: accent } : undefined}>
                          {track.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {track.artist}
                        </div>
                      </div>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        {formatTime(track.durationMs)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {audiusResults.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title font-extrabold text-base text-[var(--text-heading)] transition-colors duration-500">
                  Full-Length MP3 Streams
                </h2>
                <span className="text-[11px] text-[var(--text-muted)]">Supports EQ &amp; 8D Effects</span>
              </div>
              <div className={`divide-y divide-current/[0.06]`}>
                {audiusResults.map((track) => {
                  const active = currentTrack?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      onClick={() => onPlayTrack(track, audiusResults)}
                      className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-current/6 cursor-pointer"
                    >
                      <TrackArtwork
                        track={track}
                        isPlaying={active && isPlaying}
                        size="sm"
                        className="w-11 h-11 rounded-xl"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate" style={active ? { color: accent } : undefined}>
                          {track.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {track.artist} · {track.genre}
                        </div>
                      </div>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        {formatTime(track.durationMs)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {itunesResults.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title font-extrabold text-base text-[var(--text-heading)] transition-colors duration-500">
                  Catalog Previews (30s)
                </h2>
                <span className="text-[11px] text-[var(--text-muted)]">Supports EQ &amp; 8D Effects</span>
              </div>
              <div className={`divide-y divide-current/[0.06]`}>
                {itunesResults.map((track) => {
                  const active = currentTrack?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      onClick={() => onPlayTrack(track, itunesResults)}
                      className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-current/6 cursor-pointer"
                    >
                      <TrackArtwork
                        track={track}
                        isPlaying={active && isPlaying}
                        size="sm"
                        className="w-11 h-11 rounded-xl"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate" style={active ? { color: accent } : undefined}>
                          {track.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {track.artist} · {track.album}
                        </div>
                      </div>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">0:30</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {matchingPlaylists.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-title font-extrabold text-base text-[var(--text-heading)] transition-colors duration-500">
                Your Playlists
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {matchingPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onPlayPlaylist(pl)}
                    className={`rounded-2xl p-3.5 flex items-center gap-3 text-left cursor-pointer hover:bg-current/6 ${surface}`}
                  >
                    <Artwork
                      gradient={`linear-gradient(135deg, ${pl.accent}, ${pl.accentSecondary})`}
                      accent={pl.accent}
                      artworkUrl={pl.artworkUrl}
                      size="sm"
                      className="w-12 h-12 rounded-xl"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold truncate">{pl.name}</div>
                      <div className="text-xs text-[var(--text-muted)] truncate">
                        YouTube Playlist
                      </div>
                    </div>
                    <Play className="w-4 h-4 shrink-0" style={{ color: accent }} fill="currentColor" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {ytResults.length === 0 &&
            audiusResults.length === 0 &&
            itunesResults.length === 0 &&
            matchingPlaylists.length === 0 && (
              <div className={`rounded-2xl p-10 text-center text-sm text-[var(--text-muted)] ${surface}`}>
                Press Enter or Search to find real music for &ldquo;{query}&rdquo;
              </div>
            )}
        </div>
      )}
    </div>
  );
};
