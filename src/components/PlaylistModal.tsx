import React, { useRef } from 'react';
import { Heart, ListMusic, Loader2, Play, RefreshCw, X } from 'lucide-react';
import {
  formatTime,
  type AppStyle,
  type Playlist,
  type ThemeMode,
  type Track,
} from '../types/music';
import { surfaceClasses } from '../store/storage';
import { Artwork, TrackArtwork } from './ArtworkCard';
import { useAnimatedMount } from '../hooks/useAnimatedMount';

interface PlaylistModalProps {
  playlist: Playlist | null;
  tracks: Track[];
  loading: boolean;
  error: string | null;
  currentTrack: Track | null;
  isPlaying: boolean;
  likedIds: string[];
  accent: string;
  appStyle: AppStyle;
  themeMode: ThemeMode;
  onClose: () => void;
  onRetry: () => void;
  onReconnect: () => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onPlayAll: () => void;
  onToggleLike: (trackId: string) => void;
}

export const PlaylistModal: React.FC<PlaylistModalProps> = ({
  playlist,
  tracks,
  loading,
  error,
  currentTrack,
  isPlaying,
  likedIds,
  accent,
  appStyle,
  themeMode,
  onClose,
  onRetry,
  onReconnect,
  onPlayTrack,
  onPlayAll,
  onToggleLike,
}) => {
  const lastPlaylistRef = useRef<Playlist | null>(playlist);
  if (playlist) lastPlaylistRef.current = playlist;
  const activePlaylist = playlist ?? lastPlaylistRef.current;
  const mount = useAnimatedMount(Boolean(playlist), 240);

  if (!mount.shouldRender || !activePlaylist) return null;

  const surface = surfaceClasses(appStyle, themeMode);
  const trackCount =
    tracks.length > 0
      ? tracks.length
      : typeof activePlaylist.itemCount === 'number'
        ? activePlaylist.itemCount
        : activePlaylist.trackIds.length;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4 transition-opacity duration-240 ease-out ${
        mount.visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-2xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl ${surface} bg-[var(--bg)] transition-[transform,opacity] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mount.visible
            ? 'opacity-100 translate-y-0 sm:scale-100'
            : 'opacity-0 translate-y-8 sm:translate-y-4 sm:scale-95'
        }`}
      >
        {/* Header */}
        <div className="p-5 border-b border-current/10 flex items-start gap-4">
          <Artwork
            gradient={`linear-gradient(135deg, ${activePlaylist.accent}, ${activePlaylist.accentSecondary})`}
            accent={activePlaylist.accent}
            artworkUrl={activePlaylist.artworkUrl || tracks[0]?.artworkUrl}
            title={activePlaylist.name}
            size="md"
            className="w-20 h-20 rounded-2xl shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <ListMusic className="w-3.5 h-3.5" style={{ color: activePlaylist.accent }} />
              <span>{activePlaylist.source === 'youtube' ? 'YouTube Music' : 'Local Playlist'}</span>
            </div>
            <h2 className="font-title font-extrabold text-xl truncate mt-0.5">
              {activePlaylist.name}
            </h2>
            {activePlaylist.description && (
              <p className="text-xs text-[var(--text-muted)] line-clamp-2 mt-0.5">
                {activePlaylist.description}
              </p>
            )}
            <div className="flex items-center gap-3 mt-3">
              <button
                type="button"
                onClick={onPlayAll}
                disabled={loading || tracks.length === 0}
                className="smooth-interactive flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold shadow cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: activePlaylist.accent || accent, color: 'var(--text-on-accent)' }}
              >
                <Play className="w-3.5 h-3.5" fill="currentColor" />
                <span>Play All</span>
              </button>
              <span className="text-xs text-[var(--text-muted)]">
                {trackCount} {trackCount === 1 ? 'track' : 'tracks'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-current/10 text-[var(--text-muted)] cursor-pointer shrink-0"
            aria-label="Close playlist"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {loading ? (
            <div className="py-14 flex flex-col items-center justify-center gap-3 text-xs text-[var(--text-muted)]">
              <Loader2 className="w-6 h-6 animate-spin" style={{ color: accent }} />
              <span>Loading playlist tracks...</span>
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-red-500/12 border border-red-500/25 p-5 text-center space-y-3">
              <p className="text-xs leading-relaxed">{error}</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onReconnect}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-current/10 hover:bg-current/20 cursor-pointer"
                >
                  Re-sign in
                </button>
                <button
                  type="button"
                  onClick={onRetry}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--text-muted)] space-y-1">
              <p className="font-semibold text-sm text-[var(--text)]">No playable tracks found</p>
              <p>This playlist has no public or available videos in YouTube Music.</p>
            </div>
          ) : (
            <div className="divide-y divide-current/8 rounded-2xl overflow-hidden">
              {tracks.map((track, idx) => {
                const active = currentTrack?.id === track.id;
                const liked = likedIds.includes(track.id);
                return (
                  <div
                    key={`${track.id}-${idx}`}
                    onClick={() => onPlayTrack(track, tracks)}
                    className="flex items-center gap-3 px-3 py-2.5 hover:bg-current/6 transition-colors cursor-pointer"
                  >
                    <span className="w-5 text-[11px] text-[var(--text-muted)] tabular-nums text-center shrink-0">
                      {idx + 1}
                    </span>
                    <TrackArtwork
                      track={track}
                      isPlaying={active && isPlaying}
                      size="sm"
                      className="w-10 h-10 rounded-xl"
                    />
                    <div className="flex-1 min-w-0">
                      <div
                        className="text-sm font-semibold truncate"
                        style={active ? { color: accent } : undefined}
                      >
                        {track.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate">
                        {track.artist}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLike(track.id);
                      }}
                      className="p-1.5 rounded-full hover:bg-current/10 cursor-pointer"
                      aria-label="Like track"
                    >
                      <Heart
                        className="w-4 h-4"
                        fill={liked ? accent : 'none'}
                        style={{ color: liked ? accent : 'var(--text-muted)' }}
                      />
                    </button>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums w-10 text-right">
                      {formatTime(track.durationMs)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
