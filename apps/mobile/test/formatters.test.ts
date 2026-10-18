import { describe, expect, it } from 'vitest';
import {
  formatDraftPick,
  formatMoney,
  formatPercentKnown,
  formatRecord,
  formatSimDate,
} from '../src/design/formatters';

const MISSING = '—';

describe('formatMoney', () => {
  it('shows exact integers with grouping and no invented currency symbol', () => {
    expect(formatMoney(0)).toBe('0');
    expect(formatMoney(950)).toBe('950');
    expect(formatMoney(1_085_000)).toBe('1,085,000');
    expect(formatMoney(Number.MAX_SAFE_INTEGER)).toBe('9,007,199,254,740,991');
  });

  it('compact form is explicitly rounded to three significant digits', () => {
    expect(formatMoney(950, { compact: true })).toBe('950');
    expect(formatMoney(12_400, { compact: true })).toBe('12.4K');
    expect(formatMoney(125_000, { compact: true })).toBe('125K');
    expect(formatMoney(1_085_000, { compact: true })).toBe('1.09M');
    expect(formatMoney(2_000_000, { compact: true })).toBe('2M');
    expect(formatMoney(2_345_000_000, { compact: true })).toBe('2.35B');
  });

  it('rolls over at unit boundaries instead of showing 1000K', () => {
    expect(formatMoney(999_999, { compact: true })).toBe('1M');
    expect(formatMoney(999_500, { compact: true })).toBe('1M');
  });

  it('returns a placeholder, never a wrong number, for invalid money', () => {
    [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 60].forEach((bad) =>
      expect(formatMoney(bad)).toBe(MISSING),
    );
  });
});

describe('formatRecord', () => {
  it('omits ties when there are none', () => {
    expect(formatRecord(11, 6, 0)).toBe('11-6');
    expect(formatRecord(11, 5, 1)).toBe('11-5-1');
    expect(formatRecord(0, 0, 0)).toBe('0-0');
    expect(formatRecord(11, 6)).toBe('11-6');
  });

  it('returns a placeholder for invalid records', () => {
    expect(formatRecord(-1, 2, 0)).toBe(MISSING);
    expect(formatRecord(1.5, 2, 0)).toBe(MISSING);
  });
});

describe('formatSimDate', () => {
  it('formats by calendar date with no time-zone or locale dependence', () => {
    expect(formatSimDate('2027-09-12')).toBe('Sun, Sep 12, 2027');
    expect(formatSimDate('2027-09-12', 'short')).toBe('Sep 12');
    expect(formatSimDate('2027-09-12', 'long')).toBe(
      'Sunday, September 12, 2027',
    );
    expect(formatSimDate('2028-02-29')).toBe('Tue, Feb 29, 2028');
    expect(formatSimDate('2027-01-01')).toBe('Fri, Jan 1, 2027');
  });

  it('returns a placeholder for malformed or impossible dates', () => {
    ['', '2027-13-01', '2027-02-30', 'tomorrow', '2027-9-1'].forEach((bad) =>
      expect(formatSimDate(bad)).toBe(MISSING),
    );
  });
});

describe('formatPercentKnown: displayed precision never exceeds what is known', () => {
  it('whole percents only when confidence is high', () => {
    expect(formatPercentKnown(0.824, 'high')).toBe('82%');
    expect(formatPercentKnown(0, 'high')).toBe('0%');
    expect(formatPercentKnown(1, 'high')).toBe('100%');
  });

  it('medium confidence rounds to the nearest 5 and says it is approximate', () => {
    expect(formatPercentKnown(0.824, 'medium')).toBe('about 80%');
    expect(formatPercentKnown(0.87, 'medium')).toBe('about 85%');
  });

  it('low confidence rounds to the nearest 10 and says it is rough', () => {
    expect(formatPercentKnown(0.824, 'low')).toBe('roughly 80%');
    expect(formatPercentKnown(0.449, 'low')).toBe('roughly 40%');
  });

  it('never prints a decimal and never masquerades 82.4% as certain', () => {
    for (let n = 0; n <= 1000; n += 1) {
      const v = n / 1000;
      (['high', 'medium', 'low'] as const).forEach((c) => {
        const out = formatPercentKnown(v, c);
        expect(out).not.toMatch(/\./);
        if (c === 'medium') expect(out).toMatch(/^about (?:\d?[05]|100)%$/);
        if (c === 'low') expect(out).toMatch(/^roughly (?:\d?0|100)%$/);
      });
    }
  });

  it('clamps and rejects out-of-range input', () => {
    expect(formatPercentKnown(1.4, 'high')).toBe('100%');
    expect(formatPercentKnown(-0.2, 'high')).toBe('0%');
    expect(formatPercentKnown(Number.NaN, 'high')).toBe(MISSING);
  });
});

describe('formatDraftPick', () => {
  it('names round and pick, with overall when known', () => {
    expect(formatDraftPick({ round: 2, pick: 14, overall: 46 })).toBe(
      'Round 2, pick 14 (46th overall)',
    );
    expect(formatDraftPick({ round: 1, pick: 1, overall: 1 })).toBe(
      'Round 1, pick 1 (1st overall)',
    );
    expect(formatDraftPick({ round: 7, pick: 40 })).toBe('Round 7, pick 40');
  });

  it('uses correct ordinals including the teens', () => {
    const ord = (n: number) =>
      formatDraftPick({ round: 1, pick: 1, overall: n }).match(
        /\((.+) overall\)/,
      )![1];
    expect(ord(2)).toBe('2nd');
    expect(ord(3)).toBe('3rd');
    expect(ord(4)).toBe('4th');
    expect(ord(11)).toBe('11th');
    expect(ord(12)).toBe('12th');
    expect(ord(13)).toBe('13th');
    expect(ord(21)).toBe('21st');
    expect(ord(22)).toBe('22nd');
    expect(ord(23)).toBe('23rd');
    expect(ord(101)).toBe('101st');
    expect(ord(111)).toBe('111th');
  });

  it('returns a placeholder for invalid picks', () => {
    expect(formatDraftPick({ round: 0, pick: 1 })).toBe(MISSING);
    expect(formatDraftPick({ round: 1, pick: 1.5 })).toBe(MISSING);
    expect(formatDraftPick({ round: 1, pick: 1, overall: 0 })).toBe(MISSING);
  });
});
