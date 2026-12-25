import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ProgressBarStyle } from '../types/music';

interface ProgressBarProps {
  progress: number; // 0..1 fallback when paused
  getFraction?: () => number;
  style: ProgressBarStyle;
  accent: string;
  isPlaying: boolean;
  onSeek: (fraction: number) => void;
  onScrub?: (fraction: number | null) => void;
  compact?: boolean;
  minimal?: boolean;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export const ProgressBar: React.FC<ProgressBarProps> = React.memo(
  ({
    progress,
    getFraction,
    style,
    accent,
    isPlaying,
    onSeek,
    onScrub,
    compact = false,
    minimal = false,
  }) => {
    const trackRef = useRef<HTMLDivElement | null>(null);
    const fillRef = useRef<HTMLDivElement | null>(null);
    const clipRef = useRef<HTMLDivElement | null>(null);
    const thumbTrackRef = useRef<HTMLDivElement | null>(null);

    const draggingRef = useRef(false);
    const dragFractionRef = useRef(progress);
    const [isDragging, setIsDragging] = useState(false);

    const applyVisual = useCallback((f: number) => {
      const clamped = clamp01(f);
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${clamped})`;
      }
      if (clipRef.current) {
        clipRef.current.style.clipPath = `inset(0 ${(1 - clamped) * 100}% 0 0)`;
      }
      if (thumbTrackRef.current) {
        thumbTrackRef.current.style.transform = `translate3d(${clamped * 100}%, 0, 0)`;
      }
    }, []);

    // Sync paused/external progress when not dragging
    useEffect(() => {
      if (!draggingRef.current) {
        applyVisual(progress);
      }
    }, [progress, applyVisual, style]);

    // 60fps GPU-composited progress loop while playing (zero React re-renders)
    useEffect(() => {
      if (!isPlaying || !getFraction) return;
      let rafId = 0;

      const tick = () => {
        if (!document.hidden && !draggingRef.current) {
          applyVisual(getFraction());
        }
        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
      return () => window.cancelAnimationFrame(rafId);
    }, [isPlaying, getFraction, applyVisual]);

    const fractionFromClientX = (clientX: number): number => {
      const el = trackRef.current;
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return 0;
      return clamp01((clientX - rect.left) / rect.width);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingRef.current = true;
      setIsDragging(true);
      const f = fractionFromClientX(e.clientX);
      dragFractionRef.current = f;
      applyVisual(f);
      onScrub?.(f);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      const f = fractionFromClientX(e.clientX);
      dragFractionRef.current = f;
      applyVisual(f);
      onScrub?.(f);
    };

    const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      setIsDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      const f = dragFractionRef.current;
      applyVisual(f);
      onScrub?.(null);
      onSeek(f);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      const cur = getFraction ? getFraction() : progress;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSeek(clamp01(cur + 0.03));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSeek(clamp01(cur - 0.03));
      }
    };

    const initialPct = clamp01(progress) * 100;

    if (style === 'squiggle' && !compact) {
      return (
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onKeyDown={handleKeyDown}
          role="slider"
          aria-label="Playback progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(initialPct)}
          tabIndex={0}
          className="relative h-8 flex items-center cursor-pointer group select-none touch-none w-full"
        >
          <div className="w-full h-[3px] rounded-full bg-white/20" />
          <div
            ref={clipRef}
            className="absolute inset-0 overflow-hidden flex items-center pointer-events-none"
            style={{
              clipPath: `inset(0 ${100 - initialPct}% 0 0)`,
              filter: `drop-shadow(0 0 6px ${accent}cc) drop-shadow(0 0 12px ${accent}66)`,
            }}
          >
            <svg
              viewBox="0 0 240 16"
              className={`h-4 w-[600px] max-w-none shrink-0 ${isPlaying ? 'animate-squiggle' : ''}`}
              fill="none"
            >
              <path
                d="M0 8 Q 6 2, 12 8 T 24 8 T 36 8 T 48 8 T 60 8 T 72 8 T 84 8 T 96 8 T 108 8 T 120 8 T 132 8 T 144 8 T 156 8 T 168 8 T 180 8 T 192 8 T 204 8 T 216 8 T 228 8 T 240 8 T 252 8 T 264 8"
                stroke={accent}
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div
            ref={thumbTrackRef}
            className="absolute inset-0 pointer-events-none will-change-transform"
            style={{ transform: `translate3d(${initialPct}%, 0, 0)` }}
          >
            {/* Soft luminous aura right at the active playhead tip */}
            <div
              className="absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 w-10 h-5 rounded-full pointer-events-none"
              style={{
                background: `radial-gradient(circle, rgba(255,255,255,0.65) 0%, ${accent}66 40%, transparent 72%)`,
              }}
            />
            <div
              className={`absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white transition-transform ${
                isDragging ? 'w-4 h-4 scale-115' : 'w-3 h-3 group-hover:scale-125'
              }`}
              style={{
                boxShadow: `0 0 10px rgba(255,255,255,0.9), 0 0 16px ${accent}`,
              }}
            />
          </div>
        </div>
      );
    }

    const trackHeight = compact
      ? 'h-1'
      : minimal
        ? isDragging
          ? 'h-[4px]'
          : 'h-[3px]'
        : isDragging
          ? 'h-2.5'
          : 'h-1.5 group-hover:h-2';

    const fillColor = minimal ? '#cfd5da' : accent;

    return (
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onKeyDown={handleKeyDown}
        role="slider"
        aria-label="Playback progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(initialPct)}
        tabIndex={0}
        className={`relative ${compact ? 'h-3' : minimal ? 'h-6' : 'h-8'} flex items-center cursor-pointer group select-none touch-none w-full`}
      >
        <div
          className={`w-full ${trackHeight} rounded-full transition-[height] duration-150 relative overflow-hidden ${
            minimal ? 'bg-white/20' : 'bg-current/25'
          }`}
        >
          <div
            ref={fillRef}
            className="w-full h-full origin-left will-change-transform"
            style={{
              transform: `scaleX(${clamp01(progress)})`,
              backgroundColor: fillColor,
              boxShadow:
                !minimal && style === 'glow'
                  ? `0 0 12px ${accent}, 0 0 4px ${accent}`
                  : 'none',
            }}
          />
        </div>
        {!compact && (
          <div
            ref={thumbTrackRef}
            className="absolute inset-0 pointer-events-none will-change-transform"
            style={{ transform: `translate3d(${initialPct}%, 0, 0)` }}
          >
            <div
              className={`absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-100 ${
                minimal
                  ? isDragging
                    ? 'w-3.5 h-3.5 scale-110 bg-[#e2e7eb]'
                    : 'w-2.5 h-2.5 bg-[#cfd5da] group-hover:scale-125'
                  : isDragging
                    ? 'w-4.5 h-4.5 scale-115 bg-white shadow-md'
                    : 'w-3.5 h-3.5 bg-white shadow-md group-hover:scale-125'
              }`}
              style={
                minimal
                  ? { boxShadow: '0 1px 4px rgba(0,0,0,0.4)' }
                  : {
                      border: `2px solid ${accent}`,
                      boxShadow:
                        style === 'glow'
                          ? `0 0 12px ${accent}`
                          : '0 2px 6px rgba(0,0,0,0.45)',
                    }
              }
            />
          </div>
        )}
      </div>
    );
  }
);

ProgressBar.displayName = 'ProgressBar';
