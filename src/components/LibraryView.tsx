import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  Pin,
  Play,
  Plus,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import {
  formatTime,
  type AppStyle,
  type Playlist,
  type ThemeMode,
  type Track,
} from '../types/music';
import { surfaceClasses } from '../store/storage';
import { ApiWarningBanner } from './ApiWarningBanner';
import { Artwork, TrackArtwork } from './ArtworkCard';

export type LibTab = 'songs' | 'playlists' | 'artists' | 'albums' | 'liked' | 'local';

interface LibraryViewProps {
  tracks: Track[];
  ytLikedTracks: Track[];
  localTracks: Track[];
  playlists: Playlist[];
  subscribedArtists?: Array<{ id: string; name: string; artworkUrl?: string }>;
  likedIds: string[];
  speedDialIds: string[];
  currentTrack: Track | null;
  isPlaying: boolean;
  externalTab?: LibTab;
  onTabChange?: (tab: LibTab) => void;
  apiWarning?: string | null;
  accent: string;
  appStyle: AppStyle;
  themeMode: ThemeMode;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onToggleLike: (trackId: string) => void;
  onTogglePin: (trackId: string) => void;
  onImportFiles: (files: FileList) => void;
  onDeleteLocalTrack?: (trackId: string) => void;
  onCreatePlaylist: (name: string, description: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
  onPlayPlaylist: (playlist: Playlist) => void;
  onAddTrackToPlaylist: (playlistId: string, trackId: string) => void;
  onReconnect?: () => void;
  onRetryLoad?: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  tracks,
  ytLikedTracks,
  localTracks,
  playlists,
  subscribedArtists = [],
  likedIds,
  speedDialIds,
  currentTrack,
  isPlaying,
  externalTab,
  onTabChange,
  apiWarning,
  accent,
  appStyle,
  themeMode,
  onPlayTrack,
  onToggleLike,
  onTogglePin,
  onImportFiles,
  onDeleteLocalTrack,
  onCreatePlaylist,
  onDeletePlaylist,
  onOpenPlaylist,
  onPlayPlaylist,
  onAddTrackToPlaylist,
  onReconnect,
  onRetryLoad,
}) => {
  const [tab, setTab] = useState<LibTab>(externalTab ?? 'songs');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (externalTab) {
      setTab(externalTab);
    }
  }, [externalTab]);

  const selectTab = (next: LibTab) => {
    setTab(next);
    onTabChange?.(next);
  };

  const surface = surfaceClasses(appStyle, themeMode);
  const likedTracks = [
    ...ytLikedTracks,
    ...tracks.filter(
      (t) =>
        likedIds.includes(t.id) && !ytLikedTracks.some((yt) => yt.id === t.id)
    ),
  ];

  const artistGroups = useMemo(() => {
    const map = new Map<
      string,
      { artist: string; tracks: Track[]; artworkUrl?: string; gradient: string; accent: string }
    >();
    tracks.forEach((t) => {
      const existing = map.get(t.artist);
      if (existing) {
        existing.tracks.push(t);
      } else {
        map.set(t.artist, {
          artist: t.artist,
          tracks: [t],
          artworkUrl: t.artworkUrl,
          gradient: t.coverGradient,
          accent: t.accent,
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
          accent,
        });
      }
    });
    return Array.from(map.values());
  }, [tracks, subscribedArtists, accent]);

  const albumGroups = useMemo(() => {
    const map = new Map<
      string,
      { album: string; artist: string; year: number; tracks: Track[]; artworkUrl?: string; gradient: string; accent: string }
    >();
    tracks.forEach((t) => {
      const key = `${t.album}::${t.artist}`;
      const existing = map.get(key);
      if (existing) {
        existing.tracks.push(t);
      } else {
        map.set(key, {
          album: t.album || 'Single',
          artist: t.artist,
          year: t.year,
          tracks: [t],
          artworkUrl: t.artworkUrl,
          gradient: t.coverGradient,
          accent: t.accent,
        });
      }
    });
    return Array.from(map.values());
  }, [tracks]);

  const listToRender =
    tab === 'liked' ? likedTracks : tab === 'local' ? localTracks : tracks;

  const localPlaylists = playlists.filter((p) => p.source !== 'youtube');

  return (
    <div className="px-4 sm:px-7 pt-6 pb-40 lg:pb-12 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-start justify-between gap-3 flex-wrap-reverse">
        <div className="flex items-center gap-2 pt-1">
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportFiles(e.target.files);
                selectTab('local');
              }
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 h-9 px-3.5 rounded-lg bg-current/[0.06] hover:bg-current/[0.11] text-xs font-semibold cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5" style={{ color: accent }} />
            <span>Import</span>
          </button>
          <button
            type="button"
            onClick={() => {
              selectTab('playlists');
              setCreating(true);
            }}
            className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New playlist</span>
          </button>
        </div>

        <div className="text-right ml-auto">
          <h1 className="font-title font-extrabold text-[34px] sm:text-[42px] tracking-tight leading-none">
            Library
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 tabular-nums">
            {tracks.length} songs · {likedTracks.length} liked · {playlists.length} playlists
          </p>
        </div>
      </div>

      {/* Sub Tabs — ViMusic Clean Underline Bar */}
      <div className="flex items-center gap-5 overflow-x-auto no-scrollbar border-b border-current/[0.08]">
        {(
          [
            { id: 'songs', label: `Songs (${tracks.length})` },
            { id: 'playlists', label: `Playlists (${playlists.length})` },
            { id: 'artists', label: `Artists (${artistGroups.length})` },
            { id: 'albums', label: `Albums (${albumGroups.length})` },
            { id: 'liked', label: `Liked (${likedTracks.length})` },
            { id: 'local', label: `Local (${localTracks.length})` },
          ] as Array<{ id: LibTab; label: string }>
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`relative pb-2.5 text-[13.5px] whitespace-nowrap cursor-pointer transition-colors duration-200 ${
                active
                  ? 'font-bold text-[var(--text)]'
                  : 'font-medium text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {item.label}
              <span
                className={`absolute bottom-0 inset-x-0 h-[2px] rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-center ${
                  active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                }`}
                style={{ backgroundColor: accent }}
              />
            </button>
          );
        })}
      </div>

      {creating && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            onCreatePlaylist(newName.trim(), newDesc.trim() || 'Custom Usic playlist');
            setNewName('');
            setNewDesc('');
            setCreating(false);
          }}
          className={`animate-tab-enter rounded-2xl p-4 space-y-3 ${surface}`}
        >
          <div className="font-bold text-sm">Create Local Playlist</div>
          <input
            type="text"
            placeholder="Playlist name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-current/8 text-sm outline-none focus:ring-2"
            style={{ caretColor: accent }}
            autoFocus
          />
          <input
            type="text"
            placeholder="Short description (optional)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-current/8 text-sm outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-[var(--text-muted)] hover:bg-current/8 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
            >
              Create
            </button>
          </div>
        </form>
      )}

      <div key={tab} className="animate-tab-enter">
      {tab === 'playlists' ? (
        <div className="space-y-4">
          {apiWarning && (
            <ApiWarningBanner
              message={apiWarning}
              accent={accent}
              onReconnect={onReconnect}
              onRetry={onRetryLoad}
            />
          )}

          {playlists.length === 0 ? (
            <div className={`rounded-2xl p-10 text-center space-y-2 ${surface}`}>
              <p className="text-sm font-semibold">No playlists found</p>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                Create a custom playlist or make sure YouTube access permission was granted during Google sign-in.
              </p>
              {onReconnect && (
                <button
                  type="button"
                  onClick={onReconnect}
                  className="mt-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
                >
                  Re-sign in with YouTube
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {playlists.map((pl) => (
                <div
                  key={pl.id}
                  onClick={() => onOpenPlaylist(pl)}
                  className="group flex flex-col gap-2.5 cursor-pointer"
                >
                  <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-current/[0.05]">
                    <Artwork
                      gradient={`linear-gradient(135deg, ${pl.accent}, ${pl.accentSecondary})`}
                      accent={pl.accent}
                      artworkUrl={pl.artworkUrl}
                      title={pl.name}
                      className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                      {pl.source !== 'youtube' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeletePlaylist(pl.id);
                          }}
                          className="w-8 h-8 rounded-lg bg-black/60 text-white/80 hover:text-red-400 flex items-center justify-center cursor-pointer"
                          title="Delete playlist"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayPlaylist(pl);
                        }}
                        className="w-8 h-8 rounded-lg text-white flex items-center justify-center cursor-pointer shadow"
                        style={{ backgroundColor: pl.accent }}
                        title="Play playlist"
                      >
                        <Play className="w-3.5 h-3.5 ml-0.5" fill="currentColor" />
                      </button>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[13.5px] truncate">{pl.name}</div>
                    <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5 tabular-nums">
                      <ListMusic className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {typeof pl.itemCount === 'number'
                          ? `${pl.itemCount} ${pl.itemCount === 1 ? 'track' : 'tracks'}`
                          : pl.source === 'youtube'
                            ? 'YouTube Music'
                            : `${pl.trackIds.length} songs`}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'artists' ? (
        artistGroups.length === 0 ? (
          <div className="py-12 text-center space-y-2.5">
            <User className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-60" />
            <p className="text-sm font-semibold">No artists yet</p>
            <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
              Artists from your songs, liked tracks, and subscriptions will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {artistGroups.map((group) => {
              const isPlayable = group.tracks.length > 0;
              return (
                <button
                  key={group.artist}
                  type="button"
                  onClick={() => {
                    if (isPlayable) {
                      onPlayTrack(group.tracks[0], group.tracks);
                    }
                  }}
                  disabled={!isPlayable}
                  className={`group flex flex-col items-center gap-2.5 text-center rounded-xl p-2 transition-colors ${
                    isPlayable ? 'hover:bg-current/[0.04] cursor-pointer' : 'opacity-70 cursor-default'
                  }`}
                >
                  <div className="relative aspect-square w-full max-w-[160px] rounded-full overflow-hidden bg-current/[0.06]">
                    <Artwork
                      gradient={group.gradient}
                      accent={group.accent}
                      artworkUrl={group.artworkUrl}
                      title={group.artist}
                      className="w-full h-full transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    {isPlayable && (
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                        <span
                          className="w-10 h-10 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all shadow-lg"
                          style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
                        >
                          <Play className="w-4 h-4 ml-0.5" fill="currentColor" />
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 w-full">
                    <div className="font-semibold text-[13.5px] truncate">{group.artist}</div>
                    <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      {group.tracks.length > 0
                        ? `${group.tracks.length} ${group.tracks.length === 1 ? 'song' : 'songs'}`
                        : 'Subscribed'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : tab === 'albums' ? (
        albumGroups.length === 0 ? (
          <div className="py-12 text-center space-y-2.5">
            <Disc3 className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-60" />
            <p className="text-sm font-semibold">No albums yet</p>
            <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
              Albums from your library and local music will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {albumGroups.map((group) => (
              <div
                key={`${group.album}::${group.artist}`}
                onClick={() => onPlayTrack(group.tracks[0], group.tracks)}
                className="group flex flex-col gap-2.5 cursor-pointer"
              >
                <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-current/[0.06]">
                  <Artwork
                    gradient={group.gradient}
                    accent={group.accent}
                    artworkUrl={group.artworkUrl}
                    title={group.album}
                    className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute bottom-2 right-2">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                      style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
                    >
                      <Play className="w-3.5 h-3.5 ml-0.5" fill="currentColor" />
                    </span>
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-[13.5px] truncate">{group.album}</div>
                  <div className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                    {group.artist}
                    {group.year ? ` · ${group.year}` : ''}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]/80 mt-0.5 tabular-nums flex items-center gap-1">
                    <Disc3 className="w-3 h-3 shrink-0" />
                    <span>
                      {group.tracks.length} {group.tracks.length === 1 ? 'track' : 'tracks'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : listToRender.length === 0 ? (
        <div className="py-12 text-center space-y-3">
          <p className="text-sm font-semibold">
            {tab === 'local'
              ? 'No local audio files imported yet'
              : 'Nothing in this list yet'}
          </p>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            {tab === 'local'
              ? 'Import MP3, FLAC, WAV, M4A, or OGG files from your device to play them through Usic’s real-time audio effects and equalizer.'
              : 'Like songs on YouTube Music or tap the heart icon to save tracks here.'}
          </p>
          {tab === 'local' && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-2 px-4 h-9 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
            >
              Choose audio files
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-current/[0.06]">
          {listToRender.map((track) => {
            const active = currentTrack?.id === track.id;
            const liked = likedIds.includes(track.id) || ytLikedTracks.some((y) => y.id === track.id);
            const pinned = speedDialIds.includes(track.id);
            return (
              <div
                key={track.id}
                onClick={() => onPlayTrack(track, listToRender)}
                className={`flex items-center gap-3 px-2 py-2.5 rounded-lg transition-colors cursor-pointer ${
                  active ? 'bg-current/[0.08]' : 'hover:bg-current/[0.04]'
                }`}
              >
                <TrackArtwork
                  track={track}
                  isPlaying={active && isPlaying}
                  size="sm"
                  className="w-11 h-11 rounded-md"
                />
                <div className="flex-1 min-w-0">
                  <div
                    className="text-[13.5px] font-semibold truncate"
                    style={active ? { color: accent } : undefined}
                  >
                    {track.title}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                    {track.artist} · {track.isLocal ? 'Local File' : track.album}
                  </div>
                </div>
                {localPlaylists.length > 0 && (
                  <select
                    aria-label="Add to playlist"
                    defaultValue=""
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      if (e.target.value) {
                        onAddTrackToPlaylist(e.target.value, track.id);
                        e.target.value = '';
                      }
                    }}
                    className="hidden sm:block text-[11px] bg-current/[0.07] rounded-lg px-2.5 py-1 text-[var(--text-muted)] outline-none cursor-pointer"
                  >
                    <option value="">+ Playlist</option>
                    {localPlaylists.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePin(track.id);
                  }}
                  className="w-9 h-9 rounded-full hover:bg-current/10 flex items-center justify-center cursor-pointer"
                  title={pinned ? 'Unpin from Speed Dial' : 'Pin to Speed Dial'}
                >
                  <Pin
                    className="w-3.5 h-3.5"
                    fill={pinned ? accent : 'none'}
                    style={{ color: pinned ? accent : 'var(--text-muted)' }}
                  />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLike(track.id);
                  }}
                  className="w-9 h-9 rounded-full hover:bg-current/10 flex items-center justify-center cursor-pointer"
                  aria-label="Like track"
                >
                  <Heart
                    className="w-4 h-4"
                    fill={liked ? accent : 'none'}
                    style={{ color: liked ? accent : 'var(--text-muted)' }}
                  />
                </button>
                {track.isLocal && onDeleteLocalTrack && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteLocalTrack(track.id);
                    }}
                    className="w-9 h-9 rounded-full hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-400 flex items-center justify-center cursor-pointer transition-colors"
                    title="Delete local song"
                    aria-label={`Delete ${track.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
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
  );
};
