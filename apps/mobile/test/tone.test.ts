import { describe, expect, it } from 'vitest';
import { contrastRatio, deriveTeamTheme } from '../src/design/teamTheme';
import { TONES, TONE_GLYPH, TONE_SPOKEN, toneColor } from '../src/design/tone';
import { tokens } from '../src/design/tokens';

describe('status tones are never colour alone', () => {
  it('every tone has its own glyph', () => {
    const glyphs = TONES.map((tone) => TONE_GLYPH[tone]);
    expect(new Set(glyphs).size).toBe(TONES.length);
    glyphs.forEach((glyph) => expect(glyph.length).toBeGreaterThan(0));
  });

  it('every non-neutral tone has a spoken prefix for screen readers', () => {
    TONES.filter((tone) => tone !== 'neutral').forEach((tone) =>
      expect(TONE_SPOKEN[tone].length).toBeGreaterThan(0),
    );
    const spoken = TONES.map((tone) => TONE_SPOKEN[tone]);
    expect(new Set(spoken).size).toBe(TONES.length);
  });

  it('every tone colour is readable on every surface for any team', () => {
    for (const primary of [
      '#0B2265',
      '#FFB612',
      '#000000',
      '#FFFFFF',
      undefined,
    ]) {
      const theme = deriveTeamTheme({ primary });
      for (const tone of TONES) {
        for (const surface of [tokens.color.base, tokens.color.raised]) {
          expect(
            contrastRatio(toneColor(tone, theme), surface),
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('only the accent tone follows the team; semantic tones never change', () => {
    const a = deriveTeamTheme({ primary: '#A71930' });
    const b = deriveTeamTheme({ primary: '#006778' });
    (['good', 'warning', 'danger', 'info', 'neutral'] as const).forEach(
      (tone) => expect(toneColor(tone, a)).toBe(toneColor(tone, b)),
    );
    expect(toneColor('accent', a)).not.toBe(toneColor('accent', b));
  });
});
