/**
 * Team theming with an accessibility floor.
 *
 * A franchise may tint the atmosphere (accent, rail, highlights) but the raw
 * team colour is never trusted: a derived palette is always readable on the
 * product surfaces, and text drawn on the accent is always readable on it.
 * The structural palette (base, raised, text) is never changed, so the app's
 * navigation looks the same for every team.
 *
 * Pure and deterministic. No react-native imports, no simulation imports.
 */
import { tokens } from './tokens';

export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** Minimum contrast for text and glyph-sized accents (WCAG AA, normal text). */
export const MIN_TEXT_CONTRAST = 4.5;

const HEX6 = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/;
const HEX3 = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/;

export function parseHexColor(input: unknown): Rgb | null {
  if (typeof input !== 'string') return null;
  const six = HEX6.exec(input);
  if (six) {
    return {
      r: parseInt(six[1]!, 16),
      g: parseInt(six[2]!, 16),
      b: parseInt(six[3]!, 16),
    };
  }
  const three = HEX3.exec(input);
  if (three) {
    const dup = (h: string) => parseInt(h + h, 16);
    return { r: dup(three[1]!), g: dup(three[2]!), b: dup(three[3]!) };
  }
  return null;
}

function toHex({ r, g, b }: Rgb): string {
  const part = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase();
}

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(rgb: Rgb): number {
  return (
    0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b)
  );
}

/** WCAG 2.x contrast ratio between two hex colours. Invalid input yields 1 (no contrast). */
export function contrastRatio(a: string, b: string): number {
  const ra = parseHexColor(a);
  const rb = parseHexColor(b);
  if (!ra || !rb) return 1;
  const la = luminance(ra);
  const lb = luminance(rb);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

interface Hsl {
  readonly h: number;
  readonly s: number;
  readonly l: number;
}

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

function hslToRgb({ h, s, l }: Hsl): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const sector = Math.floor(h / 60) % 6;
  const [r1, g1, b1] =
    sector === 0
      ? [c, x, 0]
      : sector === 1
        ? [x, c, 0]
        : sector === 2
          ? [0, c, x]
          : sector === 3
            ? [0, x, c]
            : sector === 4
              ? [x, 0, c]
              : [c, 0, x];
  return { r: (r1! + m) * 255, g: (g1! + m) * 255, b: (b1! + m) * 255 };
}

const SURFACES: readonly string[] = [tokens.color.base, tokens.color.raised];

function readableOnSurfaces(hex: string): boolean {
  return SURFACES.every(
    (surface) => contrastRatio(hex, surface) >= MIN_TEXT_CONTRAST,
  );
}

/**
 * Lighten a colour, keeping hue and saturation, until it is readable on every
 * product surface. Returns the colour unchanged when it already is.
 */
function makeReadable(rgb: Rgb): { hex: string; adjusted: boolean } {
  const original = toHex(rgb);
  if (readableOnSurfaces(original)) return { hex: original, adjusted: false };
  const hsl = rgbToHsl(rgb);
  for (let step = 1; step <= 100; step += 1) {
    const candidate = toHex(
      hslToRgb({ ...hsl, l: Math.min(1, hsl.l + step / 100) }),
    );
    if (readableOnSurfaces(candidate))
      return { hex: candidate, adjusted: true };
  }
  return { hex: '#FFFFFF', adjusted: true };
}

/** The most on-brand text colour that still reads on `background`. */
function readableTextOn(background: string): string {
  const candidates = [tokens.color.onAccent, '#FFFFFF', '#000000'];
  for (const candidate of candidates) {
    if (contrastRatio(candidate, background) >= MIN_TEXT_CONTRAST)
      return candidate;
  }
  // Unreachable: black or white always clears 4.5:1 against any colour.
  return '#000000';
}

export interface TeamIdentityColors {
  readonly primary?: string;
  readonly secondary?: string;
}

export interface TeamTheme {
  /** Readable accent for rails, highlights and active controls. */
  readonly accent: string;
  /** Readable text colour for content drawn on the accent. */
  readonly onAccent: string;
  /** Quiet second tint; equals `accent` when the team supplies no usable secondary. */
  readonly secondary: string;
  /** Structural palette, identical for every team. */
  readonly base: string;
  readonly raised: string;
  readonly hairline: string;
  readonly text: string;
  readonly textDim: string;
  /** True when the raw team colour had to be lightened to be readable. */
  readonly adjusted: boolean;
  /** True when no usable team colour was supplied and the product accent is used. */
  readonly fallback: boolean;
  /**
   * Identity is always carried by a structural marker (the rail) and by the team
   * name in text, never by colour alone.
   */
  readonly marker: 'rail';
}

export function deriveTeamTheme(identity: TeamIdentityColors): TeamTheme {
  const primary = parseHexColor(identity.primary);
  const secondary = parseHexColor(identity.secondary);

  const accentResult = primary
    ? makeReadable(primary)
    : { hex: tokens.color.accent, adjusted: false };
  const accent = accentResult.hex;
  const secondaryHex = secondary ? makeReadable(secondary).hex : accent;

  return {
    accent,
    onAccent: readableTextOn(accent),
    secondary: secondaryHex,
    base: tokens.color.base,
    raised: tokens.color.raised,
    hairline: tokens.color.hairline,
    text: tokens.color.text,
    textDim: tokens.color.textDim,
    adjusted: accentResult.adjusted,
    fallback: primary === null,
    marker: 'rail',
  };
}

/** The theme used before a team is chosen, and whenever team colours are unusable. */
export const DEFAULT_THEME: TeamTheme = deriveTeamTheme({});
