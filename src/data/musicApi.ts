import type {
  LyricLine,
  MoodId,
  Playlist,
  Track,
} from '../types/music';

const YT_BASE = 'https://www.googleapis.com/youtube/v3';
const AUDIUS_BASE = 'https://discoveryprovider.audius.co/v1';
const AUDIUS_APP = 'DialMusic';

const PALETTES: Array<[string, string]> = [
  ['#fa2d48', '#8f1d4e'],
  ['#38bdf8', '#312e81'],
  ['#f97316', '#dc2626'],
  ['#10b981', '#0f766e'],
  ['#a855f7', '#4c1d95'],
  ['#2563eb', '#1e3a8a'],
  ['#eab308', '#b45309'],
  ['#ec4899', '#6d28d9'],
];

function pickPalette(seed: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return PALETTES[Math.abs(hash) % PALETTES.length];
}

export class UnauthorizedError extends Error {
  constructor() {
    super('YouTube session expired');
    this.name = 'UnauthorizedError';
  }
}

export class InsufficientScopeError extends Error {
  constructor(message = 'YouTube permission was not granted during sign-in.') {
    super(message);
    this.name = 'InsufficientScopeError';
  }
}

function parseIsoDurationMs(iso?: string): number {
  if (!iso) return 180000;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 180000;
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const s = Number(m[3] || 0);
  return Math.max(1000, (h * 3600 + min * 60 + s) * 1000);
}

function decodeHtml(str: string): string {
  const el = document.createElement('textarea');
  el.innerHTML = str;
  return el.value;
}

function inferMoods(genre: string, title: string): MoodId[] {
  const text = `${genre} ${title}`.toLowerCase();
  const moods: MoodId[] = ['autoplay'];
  if (/workout|gym|bass|dubstep|trap|hard|run|drum|phonk/.test(text)) moods.push('workout');
  if (/house|trance|edm|electronic|dance|electro|techno|pop|remix/.test(text)) moods.push('energize');
  if (/indie|funk|disco|soul|happy|feel|sun|pop|r&b/.test(text)) moods.push('feel_good');
  if (/ambient|chill|lo-?fi|acoustic|piano|sleep|jazz|calm|relax/.test(text)) moods.push('relax');
  if (moods.length === 1) moods.push('feel_good');
  return moods;
}

function mapYtVideoToTrack(item: {
  id: string | { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    publishedAt?: string;
    description?: string;
    thumbnails?: Record<string, { url?: string }>;
  };
  contentDetails?: { duration?: string };
}): Track | null {
  const videoId = typeof item.id === 'string' ? item.id : item.id?.videoId;
  if (!videoId || !item.snippet) return null;
  const rawTitle = decodeHtml(item.snippet.title || 'Untitled');
  if (rawTitle === 'Deleted video' || rawTitle === 'Private video') return null;

  const channel = decodeHtml(item.snippet.channelTitle || 'YouTube Music').replace(/ - Topic$/, '');
  const thumb =
    item.snippet.thumbnails?.maxres?.url ||
    item.snippet.thumbnails?.high?.url ||
    item.snippet.thumbnails?.medium?.url ||
    item.snippet.thumbnails?.default?.url;
  const [c1, c2] = pickPalette(videoId);

  return {
    id: `yt-${videoId}`,
    youtubeVideoId: videoId,
    title: rawTitle,
    artist: channel,
    album: 'YouTube Music',
    year: item.snippet.publishedAt ? new Date(item.snippet.publishedAt).getFullYear() : 2025,
    durationMs: parseIsoDurationMs(item.contentDetails?.duration),
    moods: inferMoods('YouTube Music', rawTitle),
    genre: 'YouTube Music',
    accent: c1,
    accentSecondary: c2,
    coverGradient: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`,
    artworkUrl: thumb,
    source: 'youtube',
    qualityLabel: 'YouTube Music',
  };
}

export function isNonOAuthSessionToken(token: string | null | undefined): boolean {
  return !token || token === 'guest-token';
}

async function ytFetch<T>(path: string, token: string): Promise<T> {
  if (isNonOAuthSessionToken(token)) {
    throw new UnauthorizedError();
  }
  const res = await fetch(`${YT_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    throw new UnauthorizedError();
  }
  if (!res.ok) {
    let reason = '';
    let message = `YouTube request failed (${res.status})`;
    try {
      const errJson = (await res.json()) as {
        error?: { message?: string; errors?: Array<{ reason?: string }> };
      };
      message = errJson.error?.message || message;
      reason = errJson.error?.errors?.[0]?.reason || '';
    } catch {
      // Ignore parse error
    }
    if (res.status === 403 && /insufficient|scope/i.test(`${reason} ${message}`)) {
      throw new InsufficientScopeError(message);
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function fetchYouTubeUserLibrary(token: string): Promise<{
  likedTracks: Track[];
  playlists: Playlist[];
  popularTracks: Track[];
  subscribedArtists: Array<{ id: string; name: string; artworkUrl?: string }>;
  apiWarning: string | null;
}> {
  let apiWarning: string | null = null;

  if (isNonOAuthSessionToken(token)) {
    return {
      likedTracks: [],
      playlists: [],
      popularTracks: [],
      subscribedArtists: [],
      apiWarning: null,
    };
  }

  const playlistsPromise = ytFetch<{ items?: Array<Record<string, unknown>> }>(
    '/playlists?part=snippet,contentDetails&mine=true&maxResults=50',
    token
  );

  const channelsPromise = ytFetch<{
    items?: Array<{
      contentDetails?: { relatedPlaylists?: { likes?: string } };
      snippet?: { thumbnails?: Record<string, { url?: string }> };
    }>;
  }>('/channels?part=contentDetails,snippet&mine=true', token).catch((err) => {
    if (err instanceof UnauthorizedError || err instanceof InsufficientScopeError) throw err;
    return { items: [] };
  });

  const likesPromise = ytFetch<{ items?: Array<Record<string, unknown>> }>(
    '/videos?part=snippet,contentDetails&myRating=like&maxResults=25',
    token
  ).catch((err) => {
    if (err instanceof UnauthorizedError || err instanceof InsufficientScopeError) throw err;
    return { items: [] };
  });

  const popularPromise = ytFetch<{ items?: Array<Record<string, unknown>> }>(
    '/videos?part=snippet,contentDetails&chart=mostPopular&videoCategoryId=10&maxResults=20',
    token
  ).catch((err) => {
    if (err instanceof UnauthorizedError || err instanceof InsufficientScopeError) throw err;
    return { items: [] };
  });

  const subsPromise = ytFetch<{ items?: Array<Record<string, unknown>> }>(
    '/subscriptions?part=snippet&mine=true&maxResults=25',
    token
  ).catch((err) => {
    if (err instanceof UnauthorizedError || err instanceof InsufficientScopeError) throw err;
    return { items: [] };
  });

  let playlistsRaw: Array<Record<string, unknown>> = [];
  try {
    const res = await playlistsPromise;
    playlistsRaw = res.items ?? [];
  } catch (err) {
    if (err instanceof UnauthorizedError || err instanceof InsufficientScopeError) {
      throw err;
    }
    apiWarning = err instanceof Error ? err.message : 'Unable to load YouTube playlists.';
  }

  const [channelsRes, likesRes, popularRes, subsRes] = await Promise.all([
    channelsPromise,
    likesPromise,
    popularPromise,
    subsPromise,
  ]);

  const likedTracks = (likesRes.items ?? [])
    .map((item) => mapYtVideoToTrack(item as Parameters<typeof mapYtVideoToTrack>[0]))
    .filter((t): t is Track => Boolean(t));

  const popularTracks = (popularRes.items ?? [])
    .map((item) => mapYtVideoToTrack(item as Parameters<typeof mapYtVideoToTrack>[0]))
    .filter((t): t is Track => Boolean(t));

  const playlists: Playlist[] = playlistsRaw.map((raw) => {
    const id = String(raw.id ?? '');
    const snippet = (raw.snippet ?? {}) as {
      title?: string;
      description?: string;
      publishedAt?: string;
      thumbnails?: Record<string, { url?: string }>;
    };
    const contentDetails = (raw.contentDetails ?? {}) as { itemCount?: number };
    const [c1, c2] = pickPalette(id);
    const thumb =
      snippet.thumbnails?.high?.url ||
      snippet.thumbnails?.medium?.url ||
      snippet.thumbnails?.default?.url;
    return {
      id: `ytpl-${id}`,
      name: decodeHtml(snippet.title || 'YouTube Playlist'),
      description: decodeHtml(snippet.description || 'YouTube Music playlist'),
      trackIds: [],
      itemCount: contentDetails.itemCount,
      artworkUrl: thumb,
      accent: c1,
      accentSecondary: c2,
      createdAt: snippet.publishedAt ? new Date(snippet.publishedAt).getTime() : Date.now(),
      source: 'youtube',
    };
  });

  // Include the user's Liked Music / Liked Videos playlist if available
  const likesPlaylistId = channelsRes.items?.[0]?.contentDetails?.relatedPlaylists?.likes;
  if (likesPlaylistId || likedTracks.length > 0) {
    playlists.unshift({
      id: `ytpl-${likesPlaylistId || 'LL'}`,
      name: 'Liked Music',
      description: 'Your liked music & videos from YouTube',
      trackIds: likedTracks.map((t) => t.id),
      tracks: likedTracks,
      itemCount: likedTracks.length > 0 ? likedTracks.length : undefined,
      artworkUrl: likedTracks[0]?.artworkUrl,
      accent: '#fa2d48',
      accentSecondary: '#8f1d4e',
      createdAt: Date.now(),
      source: 'youtube',
    });
  }

  const subscribedArtists = (subsRes.items ?? []).map((raw) => {
    const snippet = (raw.snippet ?? {}) as {
      title?: string;
      resourceId?: { channelId?: string };
      thumbnails?: Record<string, { url?: string }>;
    };
    return {
      id: snippet.resourceId?.channelId ?? String(raw.id ?? ''),
      name: decodeHtml(snippet.title || 'Artist'),
      artworkUrl: snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url,
    };
  });

  return { likedTracks, playlists, popularTracks, subscribedArtists, apiWarning };
}

export async function fetchYouTubePlaylistTracks(
  playlistId: string,
  token: string
): Promise<Track[]> {
  if (isNonOAuthSessionToken(token)) return [];
  const rawId = playlistId.replace(/^ytpl-/, '');
  const data = await ytFetch<{
    items?: Array<{
      snippet?: {
        title?: string;
        videoOwnerChannelTitle?: string;
        channelTitle?: string;
        publishedAt?: string;
        resourceId?: { videoId?: string };
        thumbnails?: Record<string, { url?: string }>;
      };
    }>;
  }>(`/playlistItems?part=snippet&playlistId=${encodeURIComponent(rawId)}&maxResults=50`, token);

  const ids = (data.items ?? [])
    .map((i) => i.snippet?.resourceId?.videoId)
    .filter((v): v is string => Boolean(v));

  if (ids.length === 0) return [];

  const details = await ytFetch<{ items?: Array<Record<string, unknown>> }>(
    `/videos?part=snippet,contentDetails&id=${ids.slice(0, 50).join(',')}`,
    token
  );

  return (details.items ?? [])
    .map((item) => mapYtVideoToTrack(item as Parameters<typeof mapYtVideoToTrack>[0]))
    .filter((t): t is Track => Boolean(t));
}

export async function searchYouTubeMusic(
  query: string,
  token: string
): Promise<Track[]> {
  if (isNonOAuthSessionToken(token)) return [];
  const search = await ytFetch<{
    items?: Array<{ id?: { videoId?: string } }>;
  }>(
    `/search?part=snippet&type=video&videoCategoryId=10&maxResults=16&q=${encodeURIComponent(
      query
    )}`,
    token
  );

  const ids = (search.items ?? [])
    .map((i) => i.id?.videoId)
    .filter((v): v is string => Boolean(v));

  if (ids.length === 0) return [];

  const details = await ytFetch<{ items?: Array<Record<string, unknown>> }>(
    `/videos?part=snippet,contentDetails&id=${ids.join(',')}`,
    token
  );

  return (details.items ?? [])
    .map((item) => mapYtVideoToTrack(item as Parameters<typeof mapYtVideoToTrack>[0]))
    .filter((t): t is Track => Boolean(t));
}

// ---------- Audius Full-Length Audio Streams (CORS-enabled MP3 -> full DSP chain!) ----------

interface AudiusRawTrack {
  id: string;
  title?: string;
  genre?: string;
  mood?: string;
  duration?: number;
  release_date?: string;
  is_streamable?: boolean;
  access?: { stream?: boolean };
  stream_conditions?: unknown;
  artwork?: { '150x150'?: string; '480x480'?: string; '1000x1000'?: string };
  user?: { name?: string };
}

function mapAudiusTrack(t: AudiusRawTrack): Track | null {
  if (!t.id || t.is_streamable === false || t.access?.stream === false || t.stream_conditions) {
    return null;
  }
  const durSec = Number(t.duration || 0);
  if (durSec < 25 || durSec > 900) return null; // keep standard song lengths
  const [c1, c2] = pickPalette(t.id);
  const genre = t.genre || 'Electronic';
  return {
    id: `aud-${t.id}`,
    title: t.title?.trim() || 'Untitled Track',
    artist: t.user?.name?.trim() || 'Independent Artist',
    album: genre,
    year: t.release_date ? new Date(t.release_date).getFullYear() : 2025,
    durationMs: durSec * 1000,
    moods: inferMoods(genre, `${t.title ?? ''} ${t.mood ?? ''}`),
    genre,
    accent: c1,
    accentSecondary: c2,
    coverGradient: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`,
    artworkUrl: t.artwork?.['480x480'] || t.artwork?.['1000x1000'] || t.artwork?.['150x150'],
    audioUrl: `${AUDIUS_BASE}/tracks/${encodeURIComponent(t.id)}/stream?app_name=${AUDIUS_APP}`,
    source: 'audius',
    qualityLabel: 'MP3 Stream · DSP Ready',
  };
}

export async function fetchAudiusTrending(genre?: string): Promise<Track[]> {
  const url = genre
    ? `${AUDIUS_BASE}/tracks/trending?genre=${encodeURIComponent(genre)}&limit=25&app_name=${AUDIUS_APP}`
    : `${AUDIUS_BASE}/tracks/trending?limit=30&app_name=${AUDIUS_APP}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as { data?: AudiusRawTrack[] };
  return (json.data ?? [])
    .map(mapAudiusTrack)
    .filter((t): t is Track => Boolean(t));
}

export async function searchAudiusTracks(query: string): Promise<Track[]> {
  const res = await fetch(
    `${AUDIUS_BASE}/tracks/search?query=${encodeURIComponent(query)}&app_name=${AUDIUS_APP}`
  );
  if (!res.ok) return [];
  const json = (await res.json()) as { data?: AudiusRawTrack[] };
  return (json.data ?? [])
    .map(mapAudiusTrack)
    .filter((t): t is Track => Boolean(t))
    .slice(0, 15);
}

// ---------- iTunes Catalog Search & Live Top Charts (Mainstream AAC Previews, CORS-enabled) ----------

interface ItunesRawItem {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  primaryGenreName?: string;
  releaseDate?: string;
  trackTimeMillis?: number;
  previewUrl?: string;
  artworkUrl100?: string;
}

interface ItunesRssLink {
  attributes?: {
    rel?: string;
    type?: string;
    href?: string;
  };
}

interface ItunesRssEntry {
  'im:name'?: { label?: string };
  'im:artist'?: { label?: string };
  'im:collection'?: { 'im:name'?: { label?: string } };
  'im:image'?: Array<{ label?: string }>;
  'im:releaseDate'?: { label?: string };
  category?: { attributes?: { term?: string; label?: string } };
  id?: { attributes?: { 'im:id'?: string } };
  link?: ItunesRssLink[] | ItunesRssLink;
}

function mapItunesRssEntry(entry: ItunesRssEntry): Track | null {
  const id = entry.id?.attributes?.['im:id'];
  const links = Array.isArray(entry.link) ? entry.link : entry.link ? [entry.link] : [];
  const enclosure = links.find(
    (l) => l.attributes?.rel === 'enclosure' || l.attributes?.type?.startsWith('audio/')
  );
  const audioUrl = enclosure?.attributes?.href;
  if (!id || !audioUrl) return null;

  const images = entry['im:image'] ?? [];
  const bestImg = images[images.length - 1]?.label;
  const artworkUrl = bestImg
    ? bestImg.replace(/\/\d+x\d+bb\.(png|jpg)$/i, '/600x600bb.$1')
    : undefined;
  const genre = entry.category?.attributes?.term || entry.category?.attributes?.label || 'Pop';
  const title = entry['im:name']?.label?.trim() || 'Untitled';
  const artist = entry['im:artist']?.label?.trim() || 'Artist';
  const album = entry['im:collection']?.['im:name']?.label?.trim() || 'Single';
  const releaseStr = entry['im:releaseDate']?.label;
  const [c1, c2] = pickPalette(id);

  return {
    id: `itn-${id}`,
    title,
    artist,
    album,
    year: releaseStr ? new Date(releaseStr).getFullYear() : 2025,
    durationMs: 30000,
    moods: inferMoods(genre, `${title} ${artist}`),
    genre,
    accent: c1,
    accentSecondary: c2,
    coverGradient: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`,
    artworkUrl,
    audioUrl,
    source: 'itunes',
    qualityLabel: 'Apple Music Preview · DSP Ready',
  };
}

export async function fetchItunesTopSongs(limit = 30, genreId?: number): Promise<Track[]> {
  const url = genreId
    ? `https://itunes.apple.com/us/rss/topsongs/limit=${limit}/genre=${genreId}/json`
    : `https://itunes.apple.com/us/rss/topsongs/limit=${limit}/json`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as { feed?: { entry?: ItunesRssEntry[] } };
  return (json.feed?.entry ?? [])
    .map(mapItunesRssEntry)
    .filter((t): t is Track => Boolean(t));
}

export async function fetchGuestMusicFeed(): Promise<{
  tracks: Track[];
  quickPicks: Track[];
  trending: Track[];
  playlists: Playlist[];
  artists: Array<{ id: string; name: string; artworkUrl?: string }>;
}> {
  const [topCharts, popHits, hipHopHits, electronicHits, audius] = await Promise.all([
    fetchItunesTopSongs(30).catch(() => [] as Track[]),
    fetchItunesTopSongs(15, 14).catch(() => [] as Track[]), // Pop
    fetchItunesTopSongs(15, 18).catch(() => [] as Track[]), // Hip-Hop/Rap
    fetchItunesTopSongs(15, 7).catch(() => [] as Track[]), // Electronic
    fetchAudiusTrending().catch(() => [] as Track[]),
  ]);

  const seen = new Set<string>();
  const dedupe = (list: Track[]) =>
    list.filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });

  const uniqueCharts = dedupe(topCharts);
  const uniquePop = dedupe(popHits);
  const uniqueHipHop = dedupe(hipHopHits);
  const uniqueElectronic = dedupe(electronicHits);
  const uniqueAudius = dedupe(audius);

  const allTracks = [
    ...uniqueCharts,
    ...uniquePop,
    ...uniqueHipHop,
    ...uniqueElectronic,
    ...uniqueAudius,
  ];

  const quickPicks = [...uniqueCharts.slice(0, 12), ...uniquePop.slice(0, 6), ...uniqueAudius.slice(0, 6)];
  const trending = [...uniqueCharts.slice(12), ...uniqueHipHop.slice(0, 8), ...uniqueAudius.slice(0, 10)];

  const playlists: Playlist[] = [];
  if (uniqueCharts.length > 0) {
    playlists.push({
      id: 'guest-top-charts',
      name: 'Today’s Top Hits',
      description: 'Live top-charting tracks right now',
      trackIds: uniqueCharts.map((t) => t.id),
      tracks: uniqueCharts.slice(0, 20),
      itemCount: Math.min(20, uniqueCharts.length),
      artworkUrl: uniqueCharts[0]?.artworkUrl,
      accent: '#fa2d48',
      accentSecondary: '#8f1d4e',
      createdAt: Date.now(),
      source: 'local',
    });
  }
  const popMix = [...uniquePop, ...popHits].slice(0, 15);
  if (popMix.length > 0) {
    playlists.push({
      id: 'guest-pop-mix',
      name: 'Pop Replay',
      description: 'Popular pop hits & rising favorites',
      trackIds: popMix.map((t) => t.id),
      tracks: popMix,
      itemCount: popMix.length,
      artworkUrl: popMix[0]?.artworkUrl,
      accent: '#38bdf8',
      accentSecondary: '#312e81',
      createdAt: Date.now() - 1000,
      source: 'local',
    });
  }
  const hipHopMix = [...uniqueHipHop, ...hipHopHits].slice(0, 15);
  if (hipHopMix.length > 0) {
    playlists.push({
      id: 'guest-hiphop-mix',
      name: 'Hip-Hop & Rap Wave',
      description: 'Trending hip-hop & rap chart selections',
      trackIds: hipHopMix.map((t) => t.id),
      tracks: hipHopMix,
      itemCount: hipHopMix.length,
      artworkUrl: hipHopMix[0]?.artworkUrl,
      accent: '#f97316',
      accentSecondary: '#dc2626',
      createdAt: Date.now() - 2000,
      source: 'local',
    });
  }
  const electroMix = [...uniqueElectronic, ...uniqueAudius].slice(0, 15);
  if (electroMix.length > 0) {
    playlists.push({
      id: 'guest-electronic-mix',
      name: 'Electronic & Full Streams',
      description: 'Full-length Audius streams & electronic hits',
      trackIds: electroMix.map((t) => t.id),
      tracks: electroMix,
      itemCount: electroMix.length,
      artworkUrl: electroMix[0]?.artworkUrl,
      accent: '#a855f7',
      accentSecondary: '#4c1d95',
      createdAt: Date.now() - 3000,
      source: 'local',
    });
  }

  const artistMap = new Map<string, { id: string; name: string; artworkUrl?: string }>();
  for (const t of allTracks) {
    if (!artistMap.has(t.artist)) {
      artistMap.set(t.artist, {
        id: `artist-${t.artist.toLowerCase().replace(/\s+/g, '-')}`,
        name: t.artist,
        artworkUrl: t.artworkUrl,
      });
    }
    if (artistMap.size >= 16) break;
  }

  return {
    tracks: allTracks,
    quickPicks: quickPicks.length > 0 ? quickPicks : allTracks,
    trending: trending.length > 0 ? trending : allTracks,
    playlists,
    artists: Array.from(artistMap.values()),
  };
}

export async function searchItunesTracks(query: string): Promise<Track[]> {
  const res = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=12`
  );
  if (!res.ok) return [];
  const json = (await res.json()) as { results?: ItunesRawItem[] };
  return (json.results ?? [])
    .filter((r) => Boolean(r.previewUrl && r.trackId))
    .map((r) => {
      const id = String(r.trackId);
      const [c1, c2] = pickPalette(id);
      const art = r.artworkUrl100?.replace('100x100bb', '600x600bb');
      return {
        id: `itn-${id}`,
        title: r.trackName || 'Untitled',
        artist: r.artistName || 'Artist',
        album: r.collectionName || 'Single',
        year: r.releaseDate ? new Date(r.releaseDate).getFullYear() : 2025,
        durationMs: 30000,
        moods: inferMoods(r.primaryGenreName || '', r.trackName || ''),
        genre: r.primaryGenreName || 'Music',
        accent: c1,
        accentSecondary: c2,
        coverGradient: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`,
        artworkUrl: art,
        audioUrl: r.previewUrl,
        source: 'itunes' as const,
        qualityLabel: 'AAC 30s Preview · DSP Ready',
      };
    });
}

// ---------- Synced Lyrics via LRCLIB (lrclib.net) ----------

const lyricsCache = new Map<string, LyricLine[]>();
const MAX_LYRICS_CACHE = 25;

export function getLyricsCacheCount(): number {
  return lyricsCache.size;
}

export function clearLyricsCache(): number {
  const count = lyricsCache.size;
  lyricsCache.clear();
  return count;
}

function parseLrcTimestamp(minStr: string, secStr: string, fracStr: string): number {
  const min = Number(minStr);
  const sec = Number(secStr);
  const frac =
    fracStr.length === 1
      ? Number(fracStr) * 100
      : fracStr.length === 2
        ? Number(fracStr) * 10
        : Number(fracStr.slice(0, 3));
  return min * 60000 + sec * 1000 + frac;
}

function parseLrc(lrc: string, fallbackDurationMs: number): LyricLine[] {
  const lines: LyricLine[] = [];
  const rawLines = lrc.split('\n');
  const tagRe = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  const wordTagRe = /<(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?>\s*([^<]+)/g;

  for (const raw of rawLines) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    tagRe.lastIndex = 0;
    while ((match = tagRe.exec(raw)) !== null) {
      timestamps.push(parseLrcTimestamp(match[1], match[2], match[3] || '0'));
    }
    if (timestamps.length === 0) continue;

    const rawBody = raw.replace(tagRe, '').trim();
    if (!rawBody) continue;

    // Parse optional enhanced LRC <mm:ss.xx> word timestamps
    const enhancedWords: Array<{ text: string; startMs: number; endMs: number }> = [];
    wordTagRe.lastIndex = 0;
    let wMatch: RegExpExecArray | null;
    while ((wMatch = wordTagRe.exec(rawBody)) !== null) {
      const wStart = parseLrcTimestamp(wMatch[1], wMatch[2], wMatch[3] || '0');
      const wText = wMatch[4].trim();
      if (wText) {
        enhancedWords.push({ text: wText, startMs: wStart, endMs: wStart + 350 });
      }
    }
    const cleanText = rawBody.replace(/<\d{1,3}:\d{2}(?:\.\d{1,3})?>/g, '').replace(/\s+/g, ' ').trim();
    if (!cleanText) continue;

    for (const startMs of timestamps) {
      lines.push({
        startMs,
        endMs: startMs + 4000,
        text: cleanText,
        words: enhancedWords.length > 0 && timestamps.length === 1 ? enhancedWords : undefined,
      });
    }
  }

  lines.sort((a, b) => a.startMs - b.startMs);

  for (let i = 0; i < lines.length; i++) {
    const nextStart = i + 1 < lines.length ? lines[i + 1].startMs : Math.max(lines[i].startMs + 4000, fallbackDurationMs);
    lines[i].endMs = Math.max(lines[i].startMs + 400, nextStart);

    if (lines[i].words && lines[i].words!.length > 0) {
      const words = lines[i].words!;
      for (let w = 0; w < words.length; w++) {
        words[w].endMs = w + 1 < words.length ? words[w + 1].startMs : lines[i].endMs;
      }
    } else {
      const words = lines[i].text.split(/\s+/).filter(Boolean);
      const span = Math.max(400, lines[i].endMs - lines[i].startMs);
      const perWord = span / Math.max(1, words.length);
      lines[i].words = words.map((w, idx) => ({
        text: w,
        startMs: Math.round(lines[i].startMs + idx * perWord),
        endMs: Math.round(lines[i].startMs + (idx + 1) * perWord),
      }));
    }
  }
  return lines;
}

function cleanLyricsQuery(rawTitle: string, rawArtist: string): { title: string; artist: string } {
  let title = rawTitle
    .replace(/\s*[\(\[](?:official\s*(?:music\s*)?(?:video|audio|lyric\s*video|visualizer)|lyrics?|audio|hd|4k|hq|explicit|remastered(?:\s*\d+)?|live|mv)[\)\]]\s*/gi, ' ')
    .replace(/\s*(?:ft\.?|feat\.?)\s+[^(\[\-|]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let artist = rawArtist
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .replace(/\s*(?:Official|Music)$/i, '')
    .trim();

  // Many YouTube music videos embed "Artist - Song Title" in the video title
  const dashSplit = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (dashSplit && dashSplit[1].length >= 2 && dashSplit[2].length >= 2) {
    artist = dashSplit[1].trim();
    title = dashSplit[2].trim();
  }

  return { title, artist };
}

interface LrclibRecord {
  duration?: number;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

function buildPlainLyrics(plain: string, durationMs: number): LyricLine[] {
  const split = plain.split('\n').map((l) => l.trim()).filter(Boolean);
  const step = Math.max(2500, Math.floor((durationMs || 180000) / Math.max(1, split.length)));
  return split.map((text, idx) => {
    const startMs = idx * step;
    const endMs = (idx + 1) * step;
    const words = text.split(/\s+/).filter(Boolean);
    const perWord = (endMs - startMs) / Math.max(1, words.length);
    return {
      startMs,
      endMs,
      text,
      words: words.map((w, wIdx) => ({
        text: w,
        startMs: Math.round(startMs + wIdx * perWord),
        endMs: Math.round(startMs + (wIdx + 1) * perWord),
      })),
    };
  });
}

export async function fetchSyncedLyrics(
  title: string,
  artist: string,
  durationMs: number
): Promise<LyricLine[]> {
  const cleaned = cleanLyricsQuery(title, artist);
  const cacheKey = `${cleaned.artist}::${cleaned.title}`.toLowerCase();
  const cached = lyricsCache.get(cacheKey);
  if (cached) return cached;

  const targetSec = Math.round((durationMs || 180000) / 1000);
  let parsed: LyricLine[] = [];

  try {
    // 1. Try exact match endpoint first for best duration + timing precision
    if (cleaned.artist && cleaned.title) {
      const exactParams = new URLSearchParams({
        track_name: cleaned.title,
        artist_name: cleaned.artist,
      });
      if (targetSec > 10 && targetSec < 1200) {
        exactParams.set('duration', String(targetSec));
      }
      const exactRes = await fetch(`https://lrclib.net/api/get?${exactParams.toString()}`);
      if (exactRes.ok) {
        const record = (await exactRes.json()) as LrclibRecord;
        if (record.syncedLyrics) {
          parsed = parseLrc(record.syncedLyrics, durationMs);
        } else if (record.plainLyrics) {
          parsed = buildPlainLyrics(record.plainLyrics, durationMs);
        }
      }
    }

    // 2. Fallback to search endpoint (structured track+artist, then combined query, then title-only)
    if (parsed.length === 0) {
      const queries = [
        `track_name=${encodeURIComponent(cleaned.title)}&artist_name=${encodeURIComponent(cleaned.artist)}`,
        `q=${encodeURIComponent(`${cleaned.artist} ${cleaned.title}`.trim())}`,
        ...(cleaned.title !== title ? [`q=${encodeURIComponent(cleaned.title)}`] : []),
      ];

      let results: LrclibRecord[] = [];
      for (const q of queries) {
        const res = await fetch(`https://lrclib.net/api/search?${q}`);
        if (!res.ok) continue;
        const list = (await res.json()) as LrclibRecord[];
        if (Array.isArray(list) && list.length > 0) {
          results = list;
          if (list.some((r) => Boolean(r.syncedLyrics))) break;
        }
      }

      const syncedCandidates = results.filter((r) => Boolean(r.syncedLyrics));
      if (syncedCandidates.length > 0) {
        syncedCandidates.sort((a, b) => {
          const da = a.duration ? Math.abs(a.duration - targetSec) : 9999;
          const db = b.duration ? Math.abs(b.duration - targetSec) : 9999;
          return da - db;
        });
        parsed = parseLrc(syncedCandidates[0].syncedLyrics!, durationMs);
      } else {
        const plain = results.find((r) => Boolean(r.plainLyrics))?.plainLyrics;
        if (plain) {
          parsed = buildPlainLyrics(plain, durationMs);
        }
      }
    }

    if (lyricsCache.size >= MAX_LYRICS_CACHE) {
      const firstKey = lyricsCache.keys().next().value;
      if (firstKey !== undefined) lyricsCache.delete(firstKey);
    }
    lyricsCache.set(cacheKey, parsed);
    return parsed;
  } catch {
    return [];
  }
}
