import React, { useEffect, useMemo, useRef } from 'react';
import type { ThemeMode } from '../types/music';
import {
  BACKGROUND_MOTIONS,
  coerceIn,
  defaultGradientColors,
  extractGradientColorsFromUrl,
  fastOutSlowIn,
  gradientColorsFromHexPair,
  lerpRgb,
  rgba,
  type BackgroundMotionId,
  type GradientColors,
} from '../styling/gradientTheme';

interface AmbientBackdropProps {
  enabled: boolean;
  artworkUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  themeMode: ThemeMode;
  motion?: BackgroundMotionId;
  emphasize?: boolean;
  className?: string;
  onPaletteChange?: (colors: GradientColors) => void;
}

const COLOR_TRANSITION_MS = 900;
const BASE_ORBIT_DURATION_MS = 11000;
const TWO_PI = Math.PI * 2;

function lerpPalette(from: GradientColors, to: GradientColors, t: number): GradientColors {
  return {
    base: lerpRgb(from.base, to.base, t),
    primary: lerpRgb(from.primary, to.primary, t),
    secondary: lerpRgb(from.secondary, to.secondary, t),
    tertiary: lerpRgb(from.tertiary, to.tertiary, t),
    highlight: lerpRgb(from.highlight, to.highlight, t),
    isDark: to.isDark,
  };
}

export const AmbientBackdrop: React.FC<AmbientBackdropProps> = React.memo(
  ({
    enabled,
    artworkUrl,
    primaryColor,
    secondaryColor,
    themeMode,
    motion = 'flowing',
    emphasize = false,
    className = 'fixed inset-0 z-0',
    onPaletteChange,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const isDark = themeMode !== 'light';

    const fallbackColors = useMemo<GradientColors>(() => {
      if (primaryColor) {
        return gradientColorsFromHexPair(primaryColor, secondaryColor, isDark);
      }
      return defaultGradientColors(isDark);
    }, [primaryColor, secondaryColor, isDark]);

    const currentPaletteRef = useRef<GradientColors>(fallbackColors);
    const startPaletteRef = useRef<GradientColors>(fallbackColors);
    const targetPaletteRef = useRef<GradientColors>(fallbackColors);
    const transitionStartRef = useRef<number>(performance.now());
    const phaseRef = useRef<number>(0);

    // Extract vibrant 64x64 palette from album art URL & start 900ms crossfade
    useEffect(() => {
      if (!enabled) {
        onPaletteChange?.(fallbackColors);
        return;
      }
      let cancelled = false;

      const setTarget = (next: GradientColors) => {
        startPaletteRef.current = currentPaletteRef.current;
        targetPaletteRef.current = next;
        transitionStartRef.current = performance.now();
        onPaletteChange?.(next);
      };

      if (!artworkUrl) {
        setTarget(fallbackColors);
        return;
      }

      setTarget(fallbackColors);
      void extractGradientColorsFromUrl(artworkUrl, isDark, fallbackColors).then((extracted) => {
        if (!cancelled) {
          setTarget(extracted);
        }
      });

      return () => {
        cancelled = true;
      };
    }, [enabled, artworkUrl, isDark, fallbackColors, onPaletteChange]);

    // Single rAF ticker driving all 4 harmonic orbits + breathing pulses + 900ms color interpolation
    useEffect(() => {
      if (!enabled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const motionSpec = BACKGROUND_MOTIONS[motion] ?? BACKGROUND_MOTIONS.flowing;
      const cycleDuration = BASE_ORBIT_DURATION_MS * motionSpec.durationScale;
      const orbit = motionSpec.orbitScale;

      const resize = () => {
        const parent = canvas.parentElement;
        const rect = parent ? parent.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
        // Downscaled low-memory buffer: gradients remain silky smooth while slashing GPU fill-rate >4x
        const scale = 0.5;
        const w = Math.max(120, Math.round(rect.width * scale));
        const h = Math.max(120, Math.round(rect.height * scale));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      };

      resize();
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
      if (ro && canvas.parentElement) ro.observe(canvas.parentElement);
      window.addEventListener('resize', resize);

      let rafId = 0;
      let lastNow = performance.now();

      const drawFrame = (now: number) => {
        const dt = Math.min(100, Math.max(0, now - lastNow));
        lastNow = now;

        if (!document.hidden) {
          phaseRef.current = (phaseRef.current + (dt / cycleDuration) * TWO_PI) % TWO_PI;
          const phase = phaseRef.current;
          const p2 = phase * 2;
          const pulse = 1 + 0.12 * Math.sin(p2);

          // 900ms FastOutSlowIn color transition
          const elapsed = now - transitionStartRef.current;
          const tRaw = coerceIn(elapsed / COLOR_TRANSITION_MS, 0, 1);
          const t = fastOutSlowIn(tRaw);
          const c = lerpPalette(startPaletteRef.current, targetPaletteRef.current, t);
          currentPaletteRef.current = c;

          const w = canvas.width;
          const h = canvas.height;
          const maxDim = Math.max(w, h);

          const orbAlpha = coerceIn(
            (c.isDark
              ? emphasize
                ? 0.86
                : 0.72
              : emphasize
                ? 0.82
                : 0.68) * motionSpec.orbAlphaBoost,
            0,
            0.95
          );

          const scrimAlpha = c.isDark
            ? emphasize
              ? 0.14
              : 0.22
            : emphasize
              ? 0.08
              : 0.16;

          const bgStart = lerpRgb(c.base, c.primary, c.isDark ? 0.24 : 0.18);
          const bgEnd = lerpRgb(c.base, c.secondary, c.isDark ? 0.22 : 0.16);

          // Base swaying linear gradient
          const lin = ctx.createLinearGradient(
            w * (0.2 + 0.28 * Math.cos(phase)),
            0,
            w * (0.8 - 0.28 * Math.cos(phase)),
            h
          );
          lin.addColorStop(0, rgba(bgStart, 1));
          lin.addColorStop(0.5, rgba(c.base, 1));
          lin.addColorStop(1, rgba(bgEnd, 1));
          ctx.fillStyle = lin;
          ctx.fillRect(0, 0, w, h);

          const drawOrb = (
            cx: number,
            cy: number,
            radius: number,
            color: [number, number, number],
            alpha: number
          ) => {
            const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
            g.addColorStop(0, rgba(color, alpha));
            g.addColorStop(1, rgba(color, 0));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, TWO_PI);
            ctx.fill();
          };

          // Orb 1 — primary
          drawOrb(
            w * (0.26 + 0.36 * orbit * Math.sin(phase)),
            h * (0.24 + 0.26 * orbit * Math.cos(phase)),
            maxDim * 0.68 * pulse,
            c.primary,
            orbAlpha
          );

          // Orb 2 — secondary
          drawOrb(
            w * (0.76 + 0.34 * orbit * Math.cos(phase + 1.1)),
            h * (0.7 + 0.28 * orbit * Math.sin(p2) * 0.85),
            maxDim * 0.72 * (2 - pulse),
            c.secondary,
            orbAlpha * 0.9
          );

          // Orb 3 — tertiary
          drawOrb(
            w * (0.48 + 0.38 * orbit * Math.sin(phase + 2.3)),
            h * (0.48 + 0.32 * orbit * Math.cos(p2 + 0.6)),
            maxDim * 0.64 * pulse,
            c.tertiary,
            orbAlpha * 0.8
          );

          // Orb 4 — highlight
          drawOrb(
            w * (0.6 + 0.3 * orbit * Math.cos(p2 + 1.8)),
            h * (0.3 + 0.26 * orbit * Math.sin(phase + 0.7)),
            maxDim * 0.5 * (2 - pulse),
            c.highlight,
            orbAlpha * (emphasize ? 0.56 : 0.36)
          );

          // Vertical scrim
          const scrim = ctx.createLinearGradient(0, 0, 0, h);
          scrim.addColorStop(0, rgba(c.base, scrimAlpha * 0.45));
          scrim.addColorStop(1, rgba(c.base, scrimAlpha * 0.95));
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, w, h);
        }

        rafId = window.requestAnimationFrame(drawFrame);
      };

      rafId = window.requestAnimationFrame(drawFrame);

      return () => {
        window.cancelAnimationFrame(rafId);
        ro?.disconnect();
        window.removeEventListener('resize', resize);
      };
    }, [enabled, motion, emphasize]);

    if (!enabled) return null;

    return (
      <canvas
        ref={canvasRef}
        className={`pointer-events-none w-full h-full block ${className}`}
        aria-hidden="true"
      />
    );
  }
);

AmbientBackdrop.displayName = 'AmbientBackdrop';

interface AlbumArtGlowProps {
  enabled: boolean;
  artworkUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  isDark?: boolean;
  motion?: BackgroundMotionId;
}

export const AlbumArtGlow: React.FC<AlbumArtGlowProps> = React.memo(
  ({ enabled, artworkUrl, primaryColor, secondaryColor, isDark = true, motion = 'flowing' }) => {
    const glowRef = useRef<HTMLDivElement | null>(null);
    const fallback = useMemo(
      () => gradientColorsFromHexPair(primaryColor, secondaryColor, isDark),
      [primaryColor, secondaryColor, isDark]
    );
    const paletteRef = useRef<GradientColors>(fallback);

    useEffect(() => {
      if (!enabled) return;
      let cancelled = false;
      paletteRef.current = fallback;
      if (!artworkUrl) return;
      void extractGradientColorsFromUrl(artworkUrl, isDark, fallback).then((extracted) => {
        if (!cancelled) paletteRef.current = extracted;
      });
      return () => {
        cancelled = true;
      };
    }, [enabled, artworkUrl, isDark, fallback]);

    useEffect(() => {
      if (!enabled) return;
      const el = glowRef.current;
      if (!el) return;
      const motionSpec = BACKGROUND_MOTIONS[motion] ?? BACKGROUND_MOTIONS.flowing;
      const durationMs = 3600 * motionSpec.durationScale;
      const startTime = performance.now();
      let rafId = 0;

      const tick = (now: number) => {
        if (!document.hidden && glowRef.current) {
          const cycle = ((now - startTime) % (durationMs * 2)) / durationMs;
          const pingPong = cycle <= 1 ? cycle : 2 - cycle;
          const eased = fastOutSlowIn(pingPong);
          const scale = 0.9 + 0.22 * eased;
          const c = paletteRef.current;
          const inner = lerpRgb(c.primary, c.highlight, 0.4);
          glowRef.current.style.transform = `scale(${scale.toFixed(3)})`;
          glowRef.current.style.background = `radial-gradient(circle, ${rgba(
            inner,
            c.isDark ? 0.48 : 0.4
          )} 0%, ${rgba(c.primary, c.isDark ? 0.16 : 0.12)} 45%, transparent 72%)`;
        }
        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
      return () => window.cancelAnimationFrame(rafId);
    }, [enabled, motion]);

    if (!enabled) return null;

    return (
      <div
        ref={glowRef}
        className="pointer-events-none absolute -inset-[28%] rounded-full will-change-transform"
        aria-hidden="true"
      />
    );
  }
);

AlbumArtGlow.displayName = 'AlbumArtGlow';
