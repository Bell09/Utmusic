import React, { useEffect, useRef, useState } from 'react';
import { ChevronUp, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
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

const HORIZONTAL_SWIPE_THRESHOLD = 48;
const UPWARD_SWIPE_THRESHOLD = 38;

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
    const pillRef = useRef<HTMLDivElement | null>(null);
    const contentRef = useRef<HTMLDivElement | null>(null);
    const [swipeHint, setSwipeHint] = useState<'none' | 'next' | 'prev' | 'expand'>('none');

    const gestureRef = useRef({
      active: false,
      pointerId: -1,
      startX: 0,
      startY: 0,
      dx: 0,
      dy: 0,
      axis: 'none' as 'none' | 'x' | 'y',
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
      el.style.transition = animated
        ? 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease'
        : 'none';
      el.style.transform = `translate3d(${tx}px, 0, 0)`;
      el.style.opacity = `${opacity}`;
    };

    const snapPillY = (ty: number, scale: number, animated: boolean) => {
      const el = pillRef.current;
      if (!el) return;
      el.style.transition = animated
        ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none';
      el.style.transform = `translate3d(0, ${ty}px, 0) scale(${scale})`;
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
        dy: 0,
        axis: 'none',
        suppressClick: false,
      };
      snapContent(0, 1, false);
      snapPillY(0, 1, false);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      if (!g.active || g.pointerId !== e.pointerId) return;
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;

      if (g.axis === 'none') {
        if (Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
          g.axis = 'x';
          g.suppressClick = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } else if (dy < -8 && Math.abs(dy) > Math.abs(dx)) {
          g.axis = 'y';
          g.suppressClick = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } else if (dy > 14 && Math.abs(dy) > Math.abs(dx)) {
          g.active = false;
          return;
        }
      }

      if (g.axis === 'x') {
        g.dx = dx;
        const opacity = Math.max(0.45, 1 - Math.abs(dx) / 200);
        snapContent(dx * 0.65, opacity, false);
        if (dx <= -24) setSwipeHint('next');
        else if (dx >= 24 && onPrev) setSwipeHint('prev');
        else setSwipeHint('none');
      } else if (g.axis === 'y') {
        g.dy = Math.min(0, dy);
        const clamped = Math.max(-72, g.dy);
        const scale = 1 + Math.min(0.03, Math.abs(clamped) / 2400);
        snapPillY(clamped * 0.72, scale, false);
        setSwipeHint(clamped <= -18 ? 'expand' : 'none');
      }
    };

    const finishGesture = (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      if (!g.active || g.pointerId !== e.pointerId) return;
      const { dx, dy, axis } = g;
      g.active = false;
      g.axis = 'none';
      g.pointerId = -1;
      setSwipeHint('none');

      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (axis === 'y') {
        if (dy <= -UPWARD_SWIPE_THRESHOLD) {
          snapPillY(-28, 1.02, true);
          resetTimerRef.current = window.setTimeout(() => {
            snapPillY(0, 1, false);
            onExpand();
          }, 90);
        } else {
          snapPillY(0, 1, true);
        }
        return;
      }

      if (axis !== 'x') return;

      if (dx <= -HORIZONTAL_SWIPE_THRESHOLD) {
        snapContent(-60, 0, true);
        resetTimerRef.current = window.setTimeout(() => {
          onNext();
          snapContent(36, 0, false);
          window.requestAnimationFrame(() => {
            snapContent(0, 1, true);
          });
        }, 120);
      } else if (dx >= HORIZONTAL_SWIPE_THRESHOLD && onPrev) {
        snapContent(60, 0, true);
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
        ref={pillRef}
        className={`animate-mini-enter lg:hidden relative w-full h-[68px] rounded-[22px] overflow-hidden backdrop-blur-xl ${glassClass} cursor-pointer select-none touch-none transition-[background-color,box-shadow,border-color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.988]`}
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
        role="region"
        aria-label="Now playing mini player. Tap or swipe up to expand, swipe left or right to skip tracks."
      >
        {/* Subtle drag handle bar */}
        <div className="pointer-events-none absolute top-[5px] left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-full bg-current opacity-20" />

        {/* Subtle directional swipe hint overlays */}
        {swipeHint === 'prev' && (
          <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center gap-1 text-[11px] font-semibold opacity-80 text-[var(--text)]">
            <SkipBack className="w-4 h-4" fill="currentColor" />
            <span>Prev</span>
          </div>
        )}
        {swipeHint === 'next' && (
          <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-1 text-[11px] font-semibold opacity-80 text-[var(--text)]">
            <span>Next</span>
            <SkipForward className="w-4 h-4" fill="currentColor" />
          </div>
        )}
        {swipeHint === 'expand' && (
          <div className="pointer-events-none absolute inset-x-0 top-1 flex items-center justify-center gap-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-85 text-[var(--text)]">
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Open player</span>
          </div>
        )}

        <div
          ref={contentRef}
          className="h-full flex items-center gap-3.5 pl-3 pr-3.5 pt-0.5 will-change-transform"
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
                className="text-[15px] font-semibold tracking-tight truncate leading-tight transition-colors duration-500"
                style={{
                  color: 'var(--text)',
                  textShadow: isLight
                    ? '0 1px 6px rgba(255,255,255,0.35)'
                    : '0 0 14px rgba(255,255,255,0.22)',
                }}
              >
                {track.title}
              </div>
              <div className="text-[12.5px] font-normal text-[var(--text-muted)] truncate mt-0.5 leading-tight transition-colors duration-500">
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

        {/* Bottom inner 60fps progress line */}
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
