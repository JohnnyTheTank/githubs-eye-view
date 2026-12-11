/**
 * Layer colours for the colour scheme (docs/features/colour-scheme.md). Sources pick colours that glow on the dark
 * globe; many are pale (#e0f2fe, #a7f3d0) and would vanish on the light one, so there they are darkened to a lightness
 * that reads on a light background. Hue and saturation stay, so a layer keeps its look.
 */
import type { Scheme } from "./scheme.ts";

/** The highest HSL lightness a layer colour keeps on the light globe. */
export const LIGHT_MAX_LIGHTNESS = 0.46;

type Hsl = [h: number, s: number, l: number];

function toHsl(hex: string): Hsl | undefined {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return undefined;
  const n = Number.parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function toHex([h, s, l]: Hsl): string {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    const v = u < 1 / 6 ? p + (q - p) * 6 * u : u < 1 / 2 ? q : u < 2 / 3 ? p + (q - p) * (2 / 3 - u) * 6 : p;
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(h + 1 / 3)}${channel(h)}${channel(h - 1 / 3)}`;
}

/** The colour to draw `hex` with in `scheme`: unchanged on the dark globe, no lighter than the cap on the light one. */
export function forScheme(hex: string, scheme: Scheme): string {
  if (scheme === "dark") return hex;
  const hsl = toHsl(hex);
  if (!hsl || hsl[2] <= LIGHT_MAX_LIGHTNESS) return hex;
  return toHex([hsl[0], hsl[1], LIGHT_MAX_LIGHTNESS]);
}
