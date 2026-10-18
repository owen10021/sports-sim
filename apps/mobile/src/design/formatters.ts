/**
 * Presentation formatters.
 *
 * Rules:
 * - No `Intl` and no locale/time-zone lookups (Hermes support is uneven, and a
 *   simulated calendar date must render identically everywhere).
 * - Invalid input yields the placeholder, never a plausible-looking wrong number.
 * - Displayed precision never exceeds the precision the player actually knows.
 *
 * Pure: no react-native imports and no simulation imports.
 */

export type KnowledgeConfidence = 'high' | 'medium' | 'low';
export type DateStyle = 'short' | 'medium' | 'long';

/** Shown in place of any value that cannot be formatted truthfully. */
export const MISSING = '—';

const UNITS = ['', 'K', 'M', 'B', 'T'] as const;

function group(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Money is a non-negative safe integer in the ruleset's synthetic unit. No
 * currency symbol is invented. The compact form is rounded to three
 * significant digits and rolls over cleanly at unit boundaries.
 */
export function formatMoney(
  amount: number,
  options: { compact?: boolean } = {},
): string {
  if (!Number.isSafeInteger(amount) || amount < 0) return MISSING;
  if (!options.compact || amount < 1000) return group(String(amount));

  const digits = String(amount).length;
  let drop = digits - 3;
  let rounded = Math.round(amount / 10 ** drop);
  if (rounded === 1000) {
    rounded = 100;
    drop += 1;
  }
  const total = String(rounded).length + drop;
  const unitIndex = Math.min(UNITS.length - 1, Math.floor((total - 1) / 3));
  const integerLength = total - 3 * unitIndex;
  const padded = String(rounded).padEnd(integerLength, '0');
  const whole = padded.slice(0, integerLength);
  const fraction = padded.slice(integerLength).replace(/0+$/, '');
  return `${whole}${fraction ? `.${fraction}` : ''}${UNITS[unitIndex]}`;
}

function isCount(n: number): boolean {
  return Number.isSafeInteger(n) && n >= 0;
}

export function formatRecord(wins: number, losses: number, ties = 0): string {
  if (!isCount(wins) || !isCount(losses) || !isCount(ties)) return MISSING;
  return ties > 0 ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const SIM_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function daysInMonth(year: number, month: number): number {
  if (month === 2)
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Format an ISO calendar date (YYYY-MM-DD). The weekday is derived from the date alone. */
export function formatSimDate(
  isoDate: string,
  style: DateStyle = 'medium',
): string {
  const match = typeof isoDate === 'string' ? SIM_DATE.exec(isoDate) : null;
  if (!match) return MISSING;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month))
    return MISSING;

  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, day);
  const weekday = WEEKDAYS[utc.getUTCDay()]!;
  const monthName = MONTHS[month - 1]!;

  if (style === 'short') return `${monthName.slice(0, 3)} ${day}`;
  if (style === 'long') return `${weekday}, ${monthName} ${day}, ${year}`;
  return `${weekday.slice(0, 3)}, ${monthName.slice(0, 3)} ${day}, ${year}`;
}

/**
 * Percentage with precision matched to confidence:
 * high = whole percent, medium = nearest 5 ("about"), low = nearest 10 ("roughly").
 */
export function formatPercentKnown(
  probability: number,
  confidence: KnowledgeConfidence,
): string {
  if (typeof probability !== 'number' || Number.isNaN(probability))
    return MISSING;
  const pct = Math.min(1, Math.max(0, probability)) * 100;
  if (confidence === 'high') return `${Math.round(pct)}%`;
  if (confidence === 'medium') return `about ${Math.round(pct / 5) * 5}%`;
  return `roughly ${Math.round(pct / 10) * 10}%`;
}

function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function isPositive(n: number): boolean {
  return Number.isSafeInteger(n) && n >= 1;
}

export interface DraftPickLabel {
  readonly round: number;
  readonly pick: number;
  readonly overall?: number;
}

export function formatDraftPick(pick: DraftPickLabel): string {
  if (!isPositive(pick.round) || !isPositive(pick.pick)) return MISSING;
  const base = `Round ${pick.round}, pick ${pick.pick}`;
  if (pick.overall === undefined) return base;
  if (!isPositive(pick.overall)) return MISSING;
  return `${base} (${ordinal(pick.overall)} overall)`;
}
