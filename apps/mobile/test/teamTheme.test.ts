import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  deriveTeamTheme,
  parseHexColor,
} from '../src/design/teamTheme';
import { tokens } from '../src/design/tokens';

const MIN_TEXT_CONTRAST = 4.5;
const GRAYS = [
  '#000000',
  '#111111',
  '#333333',
  '#777777',
  '#BBBBBB',
  '#FFFFFF',
];
const BRAND = [
  '#0B2265',
  '#A71930',
  '#FFB612',
  '#006778',
  '#4F2683',
  '#FB4F14',
  '#00338D',
  '#101820',
];

describe('parseHexColor', () => {
  it('parses #RRGGBB and #RGB, case-insensitively', () => {
    expect(parseHexColor('#FFB612')).toEqual({ r: 255, g: 182, b: 18 });
    expect(parseHexColor('#fb4')).toEqual({ r: 255, g: 187, b: 68 });
  });

  it('rejects everything else', () => {
    [
      '',
      'FFB612',
      '#FFB61',
      '#GGGGGG',
      '#FFB612FF',
      'red',
      null,
      undefined,
      12,
    ].forEach((bad) => expect(parseHexColor(bad as never)).toBeNull());
  });
});

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#0B2265', '#ECEFEA')).toBeCloseTo(
      contrastRatio('#ECEFEA', '#0B2265'),
      10,
    );
  });
});

describe('design tokens', () => {
  it('every text colour meets contrast on the base and raised surfaces', () => {
    for (const surface of [tokens.color.base, tokens.color.raised]) {
      expect(contrastRatio(tokens.color.text, surface)).toBeGreaterThanOrEqual(
        7,
      );
      expect(
        contrastRatio(tokens.color.textDim, surface),
      ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      for (const key of ['good', 'warning', 'danger', 'info'] as const) {
        expect(
          contrastRatio(tokens.color[key], surface),
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }
    }
  });

  it('touch targets are at least 44 points', () => {
    expect(tokens.touch.min).toBeGreaterThanOrEqual(44);
  });

  it('spacing is a 4-based scale', () => {
    Object.values(tokens.space).forEach((v) => expect(v % 4).toBe(0));
  });

  it('every type style has line height above font size and tabular figures available', () => {
    Object.values(tokens.type).forEach((t) =>
      expect(t.lineHeight).toBeGreaterThan(t.fontSize),
    );
    expect(tokens.numeric).toEqual(['tabular-nums']);
  });
});

describe('deriveTeamTheme', () => {
  it('is deterministic', () => {
    const a = deriveTeamTheme({ primary: '#0B2265', secondary: '#A71930' });
    const b = deriveTeamTheme({ primary: '#0B2265', secondary: '#A71930' });
    expect(a).toEqual(b);
  });

  it('keeps the raw colour when it is already readable', () => {
    const theme = deriveTeamTheme({ primary: '#FFB612' });
    expect(theme.accent).toBe('#FFB612');
    expect(theme.adjusted).toBe(false);
  });

  it('lifts an unreadably dark colour until it reads on every surface', () => {
    const theme = deriveTeamTheme({ primary: '#0B2265' });
    expect(theme.adjusted).toBe(true);
    for (const surface of [tokens.color.base, tokens.color.raised]) {
      expect(contrastRatio(theme.accent, surface)).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
    }
  });

  it('guarantees readable accent and readable text on the accent for any input', () => {
    for (const primary of [...GRAYS, ...BRAND]) {
      const theme = deriveTeamTheme({ primary });
      for (const surface of [tokens.color.base, tokens.color.raised]) {
        expect(contrastRatio(theme.accent, surface)).toBeGreaterThanOrEqual(
          MIN_TEXT_CONTRAST,
        );
      }
      expect(
        contrastRatio(theme.onAccent, theme.accent),
      ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    }
  });

  it('sweeps the colour cube without ever producing an unreadable pair', () => {
    const steps = [0, 51, 102, 153, 204, 255];
    const hex = (n: number) => n.toString(16).padStart(2, '0');
    for (const r of steps) {
      for (const g of steps) {
        for (const b of steps) {
          const theme = deriveTeamTheme({
            primary: `#${hex(r)}${hex(g)}${hex(b)}`,
          });
          expect(
            contrastRatio(theme.accent, tokens.color.raised),
          ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
          expect(
            contrastRatio(theme.onAccent, theme.accent),
          ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        }
      }
    }
  });

  it('falls back to the default accent for missing or invalid identity colours', () => {
    for (const identity of [
      {},
      { primary: 'blue' },
      { primary: '' },
      { primary: '#12' },
    ]) {
      const theme = deriveTeamTheme(identity);
      expect(theme.accent).toBe(tokens.color.accent);
      expect(theme.fallback).toBe(true);
    }
  });

  it('uses the secondary colour only as a quiet tint and keeps it readable too', () => {
    const theme = deriveTeamTheme({ primary: '#FFB612', secondary: '#101820' });
    expect(
      contrastRatio(theme.secondary, tokens.color.raised),
    ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    const plain = deriveTeamTheme({ primary: '#FFB612' });
    expect(plain.secondary).toBe(plain.accent);
  });

  it('never alters the structural palette, so navigation looks the same for every team', () => {
    const a = deriveTeamTheme({ primary: '#A71930' });
    const b = deriveTeamTheme({ primary: '#006778' });
    expect(a.base).toBe(b.base);
    expect(a.raised).toBe(b.raised);
    expect(a.base).toBe(tokens.color.base);
    expect(a.text).toBe(tokens.color.text);
  });

  it('adds a glyph so the accent is never the only signal of identity', () => {
    expect(deriveTeamTheme({ primary: '#A71930' }).marker).toBe('rail');
  });
});
