const ROLE_LABELS: Readonly<Record<string, string>> = {
  quarterback: 'QB',
  running_back: 'RB',
  fullback: 'FB',
  wide_receiver: 'WR',
  tight_end: 'TE',
  offensive_line: 'OL',
  offensive_tackle: 'OT',
  offensive_guard: 'G',
  center: 'C',
  defensive_line: 'DL',
  defensive_end: 'DE',
  defensive_tackle: 'DT',
  edge: 'EDGE',
  linebacker: 'LB',
  cornerback: 'CB',
  defensive_back: 'DB',
  safety: 'S',
  kicker: 'K',
  punter: 'P',
  long_snapper: 'LS',
  returner: 'RET',
};

const ROSTER_STATUS_LABELS: Readonly<Record<string, string>> = {
  active: 'Active',
  reserve: 'Reserve',
  practice_squad: 'Practice squad',
};

const SYNTHETIC_SUFFIX = /\s*\(synthetic\)\s*$/i;

/** Presentation-only cleanup. Authoritative names remain untouched underneath. */
export function footballDisplayName(name: string): string {
  return String(name).replace(SYNTHETIC_SUFFIX, '').trim();
}

/** Human fallback for enum-like football values. */
export function footballWords(value: string): string {
  const cleaned = footballDisplayName(String(value))
    .replaceAll('_', ' ')
    .trim();
  return cleaned.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? footballWords(role);
}

export function rosterStatusLabel(status: string | null): string {
  if (status === null) return '—';
  return ROSTER_STATUS_LABELS[status] ?? footballWords(status);
}

/** Use when the caller has an untyped string but still wants football-native wording. */
export function footballValue(value: string): string {
  if (value in ROLE_LABELS) return roleLabel(value);
  if (value in ROSTER_STATUS_LABELS) return rosterStatusLabel(value);
  return footballWords(value);
}
