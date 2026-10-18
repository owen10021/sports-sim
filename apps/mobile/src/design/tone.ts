/**
 * Status tones. Every tone pairs a colour with a glyph and the caller supplies a
 * text label, so state is never carried by colour alone.
 *
 * Pure: no react-native imports and no simulation imports.
 */
import type { TeamTheme } from './teamTheme';
import { tokens } from './tokens';

export type Tone =
  'neutral' | 'good' | 'warning' | 'danger' | 'info' | 'accent';

export const TONES: readonly Tone[] = [
  'neutral',
  'good',
  'warning',
  'danger',
  'info',
  'accent',
];

/** Plain text glyphs so they render identically everywhere and read aloud sensibly. */
export const TONE_GLYPH: Readonly<Record<Tone, string>> = {
  neutral: '•',
  good: '✓',
  warning: '!',
  danger: '✕',
  info: 'i',
  accent: '▸',
};

/** Spoken prefix for screen readers, so the glyph is never the only signal. */
export const TONE_SPOKEN: Readonly<Record<Tone, string>> = {
  neutral: '',
  good: 'Good. ',
  warning: 'Warning. ',
  danger: 'Problem. ',
  info: 'Note. ',
  accent: 'Needs attention. ',
};

export function toneColor(tone: Tone, theme: TeamTheme): string {
  switch (tone) {
    case 'good':
      return tokens.color.good;
    case 'warning':
      return tokens.color.warning;
    case 'danger':
      return tokens.color.danger;
    case 'info':
      return tokens.color.info;
    case 'accent':
      return theme.accent;
    case 'neutral':
      return tokens.color.textDim;
  }
}
