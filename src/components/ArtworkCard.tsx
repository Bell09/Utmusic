import React, { useState } from 'react';
import { Disc3, Mic2, Music2 } from 'lucide-react';
import type { Track } from '../types/music';

interface ArtworkProps {
  gradient: string;
  accent: string;
  artworkUrl?: string;
  title?: string;
  isPodcast?: boolean;
  isPlaying?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Artwork: React.FC<ArtworkProps> = React.memo(({
  gradient,
  accent,
  artworkUrl,
  title = 'Artwork',
  isPodcast = false,
  isPlaying = false,
  className = '',
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  React.useEffect(() => {
    setImgFailed(false);
    setImgLoaded(false);
  }, [artworkUrl]);

  const iconSize =
    size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-7 h-7' : size === 'lg' ? 'w-12 h-12' : 'w-20 h-20';

  const showImage = Boolean(artworkUrl && !imgFailed);

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center shrink-0 select-none transition-[background,border-radius,box-shadow] duration-300 ease-out ${className}`}
      style={{ background: gradient }}
    >
      {showImage ? (
        <img
          src={artworkUrl}
          alt={title}
          referrerPolicy="no-referrer"
          decoding="async"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover transition-[opacity,transform] duration-400 ease-out ${
            imgLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.03]'
          }`}
          loading={size === 'xl' ? 'eager' : 'lazy'}
        />
      ) : (
        <>
          <div
            className="absolute inset-0 opacity-30 transition-opacity duration-300"
            style={{
              background:
                'radial-gradient(circle at 25% 20%, rgba(255,255,255,0.45) 0%, transparent 55%), radial-gradient(circle at 80% 85%, rgba(0,0,0,0.5) 0%, transparent 60%)',
            }}
          />
          <div
            className="absolute inset-[14%] rounded-full border border-white/15 transition-all duration-300"
            style={{ boxShadow: `inset 0 0 24px ${accent}44` }}
          />
          {isPodcast ? (
            <Mic2 className={`${iconSize} text-white/85 relative z-10`} strokeWidth={1.7} />
          ) : size === 'xl' || size === 'lg' ? (
            <Disc3
              className={`${iconSize} text-white/80 relative z-10 transition-transform duration-500 ${isPlaying ? 'animate-spin' : ''}`}
              style={isPlaying ? { animationDuration: '9s' } : undefined}
              strokeWidth={1.4}
            />
          ) : (
            <Music2 className={`${iconSize} text-white/85 relative z-10`} strokeWidth={1.8} />
          )}
        </>
      )}

      {isPlaying && (size === 'sm' || size === 'md') && (
        <div className="animate-fade-soft absolute bottom-1.5 right-1.5 flex items-end gap-[2px] h-3.5 px-1 py-0.5 rounded bg-black/60 backdrop-blur-sm z-10">
          <span className="w-[2.5px] h-full bg-white rounded-full origin-bottom eq-bar-1" />
          <span className="w-[2.5px] h-full bg-white rounded-full origin-bottom eq-bar-2" />
          <span className="w-[2.5px] h-full bg-white rounded-full origin-bottom eq-bar-3" />
        </div>
      )}
    </div>
  );
});

Artwork.displayName = 'Artwork';

export const TrackArtwork: React.FC<{
  track: Track;
  isPlaying?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}> = React.memo(({ track, isPlaying, className, size }) => (
  <Artwork
    gradient={track.coverGradient}
    accent={track.accent}
    artworkUrl={track.artworkUrl}
    title={track.title}
    isPodcast={track.isPodcastEpisode}
    isPlaying={isPlaying}
    className={className}
    size={size}
  />
));

TrackArtwork.displayName = 'TrackArtwork';
