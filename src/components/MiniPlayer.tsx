import React, { useEffect, useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import type { AppStyle, MiniPlayerShape, ThemeMode, Track } from '../types/music';
import { TrackArtwork } from './ArtworkCard';

interface MiniPlayerProps {
  track: Track;
  isPlaying: boolean;
  isLiked: boolean;
  shape: MiniPlayerShape;
  appStyle: AppStyle;
  themeMode: ThemeMode;
  accent: string;
  onExpand: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev?: () => void;
  onToggleLike: () => void;
}

const SWIPE_THRESHOLD = 48;

export const MiniPlayer: React.FC<MiniPlayerProps> = React.memo(
  ({
    track,
    isPlaying,
    shape,
    themeMode,
    accent,
    onExpand,
    onTogglePlay,
    onNext,
    onPrev,
  }) => {
    const barRef = useRef<HTMLDivElement | null>(null);
    const contentRef = useRef<HTMLDivElement | null>(null);
    const gestureRef = useRef({
      active: false,
      pointerId: -1,
      startX: 0,
      startY: 0,
      dx: 0,
      locked: false,
      suppressClick: false,
    });
    const resetTimerRef = useRef<number | null>(null);

    useEffect(() => {
      const updateBar = () => {
        if (!barRef.current) return;
        const f = audioEngine.getSmoothFraction(track.durationMs);
        barRef.current.style.transform = `scaleX(${f})`;
      };

      updateBar();
      if (!isPlaying) return;

      let rafId = 0;
      const tick = () => {
        if (!document.hidden) {
          updateBar();
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
      return () => window.cancelAnimationFrame(rafId);
    }, [isPlaying, track.id, track.durationMs]);

    useEffect(() => {
      return () => {
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
      };
    }, []);

    const snapContent = (tx: number, opacity: number, animated: boolean) => {
      const el = contentRef.current;
      if (!el) return;
      el.style.transition = animated ? 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease' : 'none';
      el.style.transform = `translate3d(${tx}px, 0, 0)`;
      el.style.opacity = `${opacity}`;
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('button')) return;
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
      gestureRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        dx: 0,
        locked: false,
        suppressClick: false,
      };
      snapContent(0, 1, false);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      if (!g.active || g.pointerId !== e.pointerId) return;
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (!g.locked) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          g.locked = true;
          g.suppressClick = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } else if (Math.abs(dy) > 10) {
          g.active = false;
          return;
        }
      }
      if (g.locked) {
        g.dx = dx;
        const opacity = Math.max(0.45, 1 - Math.abs(dx) / 200);
        snapContent(dx * 0.65, opacity, false);
      }
    };

    const finishGesture = (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      if (!g.active || g.pointerId !== e.pointerId) return;
      const dx = g.dx;
      const wasLocked = g.locked;
      g.active = false;
      g.locked = false;
      g.pointerId = -1;

      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (!wasLocked) return;

      if (dx <= -SWIPE_THRESHOLD) {
        snapContent(-56, 0, true);
        resetTimerRef.current = window.setTimeout(() => {
          onNext();
          snapContent(36, 0, false);
          window.requestAnimationFrame(() => {
            snapContent(0, 1, true);
          });
        }, 120);
      } else if (dx >= SWIPE_THRESHOLD && onPrev) {
        snapContent(56, 0, true);
        resetTimerRef.current = window.setTimeout(() => {
          onPrev();
          snapContent(-36, 0, false);
          window.requestAnimationFrame(() => {
            snapContent(0, 1, true);
          });
        }, 120);
      } else {
        snapContent(0, 1, true);
      }
    };

    const isLight = themeMode === 'light';
    const glassClass = isLight
      ? 'bg-white/45 border border-black/[0.16] shadow-[0_12px_32px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.65)]'
      : 'bg-black/22 border border-white/[0.22] shadow-[0_12px_32px_rgba(0,0,0,0.36),inset_0_1px_0_rgba(255,255,255,0.12)]';

    return (
      <div
        className={`animate-mini-enter lg:hidden relative w-full h-[68px] rounded-[22px] overflow-hidden backdrop-blur-xl ${glassClass} cursor-pointer select-none touch-pan-y transition-[transform,background-color,box-shadow,border-color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.988]`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishGesture}
        onPointerCancel={finishGesture}
        onClick={() => {
          if (gestureRef.current.suppressClick) {
            gestureRef.current.suppressClick = false;
            return;
          }
          onExpand();
        }}
      >
        <div
          ref={contentRef}
          className="h-full flex items-center gap-3.5 pl-3 pr-3.5 will-change-transform"
        >
          <div key={track.id} className="animate-fade-soft flex-1 min-w-0 flex items-center gap-3.5">
            <TrackArtwork
              track={track}
              isPlaying={isPlaying}
              size="sm"
              className={`w-[44px] h-[44px] shrink-0 shadow-sm transition-[border-radius,transform] duration-300 ${
                shape === 'circular' ? 'rounded-full' : 'rounded-[12px]'
              }`}
            />
            <div className="flex-1 min-w-0">
              <div
                className="text-[15.5px] font-bold tracking-tight truncate leading-tight transition-colors duration-500"
                style={{
                  color: 'var(--text)',
                  textShadow: isLight
                    ? '0 1px 6px rgba(255,255,255,0.35)'
                    : '0 0 14px rgba(255,255,255,0.28)',
                }}
              >
                {track.title}
              </div>
              <div className="text-[13px] font-medium text-[var(--text-muted)] truncate mt-0.5 leading-tight transition-colors duration-500">
                {track.artist}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlay();
            }}
            className="smooth-interactive w-10 h-10 rounded-full hover:bg-current/10 flex items-center justify-center cursor-pointer shrink-0 text-[var(--text)]"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            <span key={isPlaying ? 'pause' : 'play'} className="animate-fade-soft flex items-center justify-center">
              {isPlaying ? (
                <Pause className="w-[20px] h-[20px]" fill="currentColor" strokeWidth={1.5} />
              ) : (
                <Play className="w-[20px] h-[20px] ml-0.5" fill="currentColor" strokeWidth={1.5} />
              )}
            </span>
          </button>
        </div>

        {/* Bottom inner 60fps progress line mirroring reference */}
        <div
          className={`pointer-events-none absolute bottom-[3px] inset-x-4 h-[2px] rounded-full overflow-hidden ${
            isLight ? 'bg-black/12' : 'bg-white/14'
          }`}
        >
          <div
            ref={barRef}
            className="h-full w-full origin-left will-change-transform rounded-full transition-[background-color] duration-300"
            style={{
              transform: 'scaleX(0)',
              backgroundColor: isLight ? accent : 'rgba(255,255,255,0.68)',
            }}
          />
        </div>
      </div>
    );
  }
);

MiniPlayer.displayName = 'MiniPlayer';
