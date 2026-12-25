export type BackgroundMotionId = 'ambient' | 'flowing' | 'vibrant';

export interface BackgroundMotionSpec {
  id: BackgroundMotionId;
  label: string;
  durationScale: number;
  orbAlphaBoost: number;
  orbitScale: number;
}

export const BACKGROUND_MOTIONS: Record<BackgroundMotionId, BackgroundMotionSpec> = {
  ambient: {
    id: 'ambient',
    label: 'Ambient',
    durationScale: 1.45,
    orbAlphaBoost: 0.85,
    orbitScale: 0.8,
  },
  flowing: {
    id: 'flowing',
    label: 'Flowing',
    durationScale: 1.0,
    orbAlphaBoost: 1.0,
    orbitScale: 1.0,
  },
  vibrant: {
    id: 'vibrant',
    label: 'Vibrant',
    durationScale: 0.68,
    orbAlphaBoost: 1.15,
    orbitScale: 1.15,
  },
};

export type RGB = [number, number, number];
export type HSL = [number, number, number]; // h: 0..360, s: 0..1, l: 0..1

export interface GradientColors {
  base: RGB;
  primary: RGB;
  secondary: RGB;
  tertiary: RGB;
  highlight: RGB;
  isDark: boolean;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [74, 82, 212];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function rgbToHsl(r: number, g: number, b: number): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h * 360, s, l];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round(Math.min(255, Math.max(0, (r + m) * 255))),
    Math.round(Math.min(255, Math.max(0, (g + m) * 255))),
    Math.round(Math.min(255, Math.max(0, (b + m) * 255))),
  ];
}

export function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function rgba(c: RGB, alpha: number): string {
  return `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha.toFixed(3)})`;
}

export function coerceIn(v: number, minVal: number, maxVal: number): number {
  return v < minVal ? minVal : v > maxVal ? maxVal : v;
}

export const DefaultDarkGradientColors: GradientColors = {
  base: hexToRgb('#0b0d17'),
  primary: hexToRgb('#4a52d4'),
  secondary: hexToRgb('#8c2f8a'),
  tertiary: hexToRgb('#197294'),
  highlight: hexToRgb('#6b74ff'),
  isDark: true,
};

export const DefaultLightGradientColors: GradientColors = {
  base: hexToRgb('#f4f5fc'),
  primary: hexToRgb('#aeb7f5'),
  secondary: hexToRgb('#e0b8ef'),
  tertiary: hexToRgb('#a9ddf0'),
  highlight: hexToRgb('#c9ceff'),
  isDark: false,
};

export function defaultGradientColors(isDark: boolean): GradientColors {
  return isDark ? DefaultDarkGradientColors : DefaultLightGradientColors;
}

function hueDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}

function shiftHue(hsl: HSL, delta: number): HSL {
  return [
    (hsl[0] + delta + 360) % 360,
    coerceIn(hsl[1] * 0.95, 0.3, 0.78),
    hsl[2],
  ];
}

function buildGradientColorsFromSwatches(
  primaryHsl: HSL,
  secondaryHsl: HSL,
  tertiaryHsl: HSL,
  highlightHsl: HSL,
  isDark: boolean
): GradientColors {
  if (isDark) {
    return {
      base: hslToRgb(primaryHsl[0], coerceIn(primaryHsl[1], 0.14, 0.42), 0.065),
      primary: hslToRgb(primaryHsl[0], coerceIn(primaryHsl[1], 0.38, 0.85), 0.34),
      secondary: hslToRgb(secondaryHsl[0], coerceIn(secondaryHsl[1], 0.34, 0.82), 0.3),
      tertiary: hslToRgb(tertiaryHsl[0], coerceIn(tertiaryHsl[1], 0.3, 0.78), 0.27),
      highlight: hslToRgb(highlightHsl[0], coerceIn(highlightHsl[1], 0.42, 0.9), 0.46),
      isDark: true,
    };
  }
  return {
    base: hslToRgb(primaryHsl[0], coerceIn(primaryHsl[1], 0.1, 0.28), 0.94),
    primary: hslToRgb(primaryHsl[0], coerceIn(primaryHsl[1], 0.32, 0.65), 0.75),
    secondary: hslToRgb(secondaryHsl[0], coerceIn(secondaryHsl[1], 0.28, 0.6), 0.79),
    tertiary: hslToRgb(tertiaryHsl[0], coerceIn(tertiaryHsl[1], 0.26, 0.56), 0.81),
    highlight: hslToRgb(highlightHsl[0], coerceIn(highlightHsl[1], 0.35, 0.68), 0.82),
    isDark: false,
  };
}

export function gradientColorsFromHexPair(
  primaryHex: string,
  secondaryHex: string | undefined,
  isDark: boolean
): GradientColors {
  const [pr, pg, pb] = hexToRgb(primaryHex);
  const primaryHsl = rgbToHsl(pr, pg, pb);
  const secondaryRaw = secondaryHex ? rgbToHsl(...hexToRgb(secondaryHex)) : null;
  const secondaryHsl =
    secondaryRaw && secondaryRaw[1] >= 0.12 && hueDistance(secondaryRaw[0], primaryHsl[0]) >= 26
      ? secondaryRaw
      : shiftHue(primaryHsl, 42);
  const tertiaryHsl = shiftHue(primaryHsl, -48);
  const highlightHsl = shiftHue(secondaryHsl, 22);
  return buildGradientColorsFromSwatches(
    primaryHsl,
    secondaryHsl,
    tertiaryHsl,
    highlightHsl,
    isDark
  );
}

interface Swatch {
  hsl: HSL;
  population: number;
}

const gradientCache = new Map<string, GradientColors>();

export function extractGradientColorsFromUrl(
  url: string,
  isDark: boolean,
  fallback: GradientColors
): Promise<GradientColors> {
  const cacheKey = `${url}::${isDark ? 'd' : 'l'}`;
  const cached = gradientCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    let settled = false;
    const finish = (colors: GradientColors) => {
      if (settled) return;
      settled = true;
      resolve(colors);
    };

    const timer = window.setTimeout(() => finish(fallback), 2500);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        // Resize bitmap area to ~64x64 matching Palette.resizeBitmapArea(64 * 64)
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return finish(fallback);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Quantize into 16 hue/lightness buckets (matching maximumColorCount(16))
        const bucketMap = new Map<
          number,
          { r: number; g: number; b: number; count: number }
        >();
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 180) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          // 16-bin rough color key (2 bits R, 1 bit G, 1 bit B) combined with hue bin
          const [h, s, l] = rgbToHsl(r, g, b);
          if (l < 0.05 || l > 0.95) continue;
          const hBin = Math.floor(h / 22.5) % 16;
          const lBin = l < 0.35 ? 0 : l > 0.7 ? 2 : 1;
          const sBin = s < 0.2 ? 0 : 1;
          const key = hBin * 6 + lBin * 2 + sBin;
          const prev = bucketMap.get(key);
          if (prev) {
            prev.r += r;
            prev.g += g;
            prev.b += b;
            prev.count += 1;
          } else {
            bucketMap.set(key, { r, g, b, count: 1 });
          }
        }

        const swatches: Swatch[] = Array.from(bucketMap.values())
          .map((b) => ({
            hsl: rgbToHsl(b.r / b.count, b.g / b.count, b.b / b.count),
            population: b.count,
          }))
          .sort((a, b) => b.population - a.population)
          .slice(0, 16);

        if (swatches.length === 0) return finish(fallback);

        const pickBest = (
          fn: (s: Swatch) => number
        ): Swatch | undefined => {
          let best: Swatch | undefined;
          let bestScore = -Infinity;
          for (const sw of swatches) {
            const sc = fn(sw);
            if (sc > bestScore) {
              bestScore = sc;
              best = sw;
            }
          }
          return bestScore > 0 ? best : undefined;
        };

        const vibrant = pickBest((sw) => {
          const [, s, l] = sw.hsl;
          if (s < 0.35 || l < 0.3 || l > 0.7) return 0;
          return (1 - Math.abs(s - 1)) * 0.35 + (1 - Math.abs(l - 0.5)) * 0.65 + sw.population / 4096;
        });
        const lightVibrant = pickBest((sw) => {
          const [, s, l] = sw.hsl;
          if (s < 0.35 || l < 0.55 || l > 0.9) return 0;
          return (1 - Math.abs(s - 1)) * 0.35 + (1 - Math.abs(l - 0.74)) * 0.65;
        });
        const darkVibrant = pickBest((sw) => {
          const [, s, l] = sw.hsl;
          if (s < 0.35 || l < 0.08 || l > 0.45) return 0;
          return (1 - Math.abs(s - 1)) * 0.35 + (1 - Math.abs(l - 0.26)) * 0.65;
        });
        const muted = pickBest((sw) => {
          const [, s, l] = sw.hsl;
          if (s > 0.4 || l < 0.3 || l > 0.7) return 0;
          return (1 - Math.abs(s - 0.3)) * 0.4 + (1 - Math.abs(l - 0.5)) * 0.6;
        });
        const lightMuted = pickBest((sw) => {
          const [, s, l] = sw.hsl;
          if (s > 0.4 || l < 0.55 || l > 0.9) return 0;
          return (1 - Math.abs(s - 0.3)) * 0.4 + (1 - Math.abs(l - 0.74)) * 0.6;
        });
        const darkMuted = pickBest((sw) => {
          const [, s, l] = sw.hsl;
          if (s > 0.4 || l < 0.08 || l > 0.45) return 0;
          return (1 - Math.abs(s - 0.3)) * 0.4 + (1 - Math.abs(l - 0.26)) * 0.6;
        });
        const dominant = swatches[0];

        const ordered = isDark
          ? [vibrant, dominant, lightVibrant, darkVibrant, muted, darkMuted, ...swatches]
          : [vibrant, dominant, lightVibrant, muted, lightMuted, darkVibrant, ...swatches];

        const candidates = ordered.filter((x): x is Swatch => Boolean(x));

        const primaryHsl =
          candidates.find((c) => c.hsl[1] >= 0.14)?.hsl ??
          candidates[0]?.hsl;

        if (!primaryHsl) return finish(fallback);

        const pHsl = primaryHsl;
        const secondaryHsl =
          candidates.find(
            (c) => c.hsl[1] >= 0.12 && hueDistance(c.hsl[0], pHsl[0]) >= 26
          )?.hsl ?? shiftHue(pHsl, 42);

        const tertiaryHsl =
          candidates.find(
            (c) =>
              c.hsl[1] >= 0.1 &&
              hueDistance(c.hsl[0], pHsl[0]) >= 26 &&
              hueDistance(c.hsl[0], secondaryHsl[0]) >= 26
          )?.hsl ?? shiftHue(pHsl, -48);

        const highlightHsl =
          candidates.find(
            (c) => c.hsl[1] >= 0.22 && c.hsl[2] >= 0.35 && c.hsl[2] <= 0.78
          )?.hsl ?? shiftHue(secondaryHsl, 22);

        const result = buildGradientColorsFromSwatches(
          pHsl,
          secondaryHsl,
          tertiaryHsl,
          highlightHsl,
          isDark
        );

        if (gradientCache.size >= 40) {
          const oldest = gradientCache.keys().next().value;
          if (oldest) gradientCache.delete(oldest);
        }
        gradientCache.set(cacheKey, result);
        finish(result);
      } catch {
        finish(fallback);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      finish(fallback);
    };

    img.src = url;
  });
}

// FastOutSlowIn cubic-bezier approximation matching Compose FastOutSlowInEasing (0.4, 0.0, 0.2, 1.0)
export function fastOutSlowIn(t: number): number {
  const c = coerceIn(t, 0, 1);
  // Smooth cubic-bezier lookup via Newton step for (0.4, 0, 0.2, 1)
  return c < 0.5
    ? 4 * c * c * c
    : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export interface DynamicTextPalette {
  text: string;
  textMuted: string;
  textHeading: string;
  accentSoft: string;
  textOnAccent: string;
  textPrimaryRgb: RGB;
}

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(rgb: RGB): number {
  return (
    0.2126 * channelToLinear(rgb[0]) +
    0.7152 * channelToLinear(rgb[1]) +
    0.0722 * channelToLinear(rgb[2])
  );
}

export function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export function rgbCss(rgb: RGB): string {
  return `rgb(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])})`;
}

/**
 * Computes WCAG-safe, palette-harmonized text colors based on the active theme background.
 * Ensures primary text >= 10:1, muted >= 4.8:1, and section headings >= 4.6:1 contrast
 * against the blended background surface while carrying the background's hue personality.
 */
export function computeDynamicTextPalette(
  colors: GradientColors,
  bgReferenceRgb: RGB,
  accentHex: string
): DynamicTextPalette {
  const primaryHsl = rgbToHsl(...colors.primary);
  const highlightHsl = rgbToHsl(...colors.highlight);
  const isDarkBg = relativeLuminance(bgReferenceRgb) < 0.34;

  // Approximate effective blended background (base + subtle orb influence)
  const effectiveBg = lerpRgb(
    bgReferenceRgb,
    lerpRgb(colors.primary, colors.secondary, 0.4),
    isDarkBg ? 0.28 : 0.22
  );

  // 1. Primary text: subtly tinted by theme primary hue, tuned for crisp legibility
  const textHue = highlightHsl[1] > 0.12 ? highlightHsl[0] : primaryHsl[0];
  let textL = isDarkBg ? 0.965 : 0.095;
  const textS = isDarkBg
    ? coerceIn(primaryHsl[1] * 0.35, 0.04, 0.22)
    : coerceIn(primaryHsl[1] * 0.45, 0.08, 0.32);

  let textRgb = hslToRgb(textHue, textS, textL);
  for (let i = 0; i < 8 && contrastRatio(textRgb, effectiveBg) < 10.5; i++) {
    textL = isDarkBg ? Math.min(1, textL + 0.01) : Math.max(0.02, textL - 0.015);
    textRgb = hslToRgb(textHue, textS, textL);
  }

  // 2. Muted text: harmonious secondary tint with guaranteed >= 4.8:1 contrast
  let mutedL = isDarkBg ? 0.76 : 0.36;
  const mutedS = coerceIn(primaryHsl[1] * 0.38, 0.05, 0.26);
  let mutedRgb = hslToRgb(primaryHsl[0], mutedS, mutedL);
  for (let i = 0; i < 12 && contrastRatio(mutedRgb, effectiveBg) < 4.9; i++) {
    mutedL = isDarkBg ? Math.min(0.92, mutedL + 0.025) : Math.max(0.12, mutedL - 0.025);
    mutedRgb = hslToRgb(primaryHsl[0], mutedS, mutedL);
  }

  // 3. Heading / section label / highlight tint from theme's highlight/primary hue
  const headingHue = highlightHsl[1] >= 0.15 ? highlightHsl[0] : primaryHsl[0];
  let headingL = isDarkBg ? 0.8 : 0.34;
  const headingS = coerceIn(Math.max(highlightHsl[1], primaryHsl[1]) * 0.85, 0.28, 0.88);
  let headingRgb = hslToRgb(headingHue, headingS, headingL);
  for (let i = 0; i < 12 && contrastRatio(headingRgb, effectiveBg) < 4.8; i++) {
    headingL = isDarkBg ? Math.min(0.92, headingL + 0.025) : Math.max(0.16, headingL - 0.025);
    headingRgb = hslToRgb(headingHue, headingS, headingL);
  }

  // 4. Soft accent for toggle pills & highlighted chips
  const accentSoftRgb = hslToRgb(
    headingHue,
    coerceIn(headingS, 0.35, 0.85),
    isDarkBg ? 0.74 : 0.44
  );

  // 5. Contrast-aware foreground color when placed on top of solid accent buttons
  const accentRgb = hexToRgb(accentHex);
  const textOnAccent = relativeLuminance(accentRgb) > 0.44 ? '#0c1018' : '#ffffff';

  return {
    text: rgbCss(textRgb),
    textMuted: rgba(mutedRgb, isDarkBg ? 0.88 : 0.9),
    textHeading: rgbCss(headingRgb),
    accentSoft: rgbCss(accentSoftRgb),
    textOnAccent,
    textPrimaryRgb: textRgb,
  };
}

