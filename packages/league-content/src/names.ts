import { hashCanonical } from '@sport-sim/sim-core';
import type { FictionalNameTier, NameEchoStrategy } from './types';

export const normalizeDisplayName = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

const FIRST = [
  'Dane',
  'Rhamel',
  'Caleb',
  'Nolan',
  'Micah',
  'Trey',
  'Jalen',
  'Malik',
  'Cameron',
  'Andre',
  'Darius',
  'Marcus',
  'Evan',
  'Julian',
  'Isaiah',
  'Devin',
];
const LAST = [
  'Mayes',
  'Stevens',
  'Garner',
  'Hollis',
  'Mercer',
  'Bennett',
  'Calloway',
  'Whitaker',
  'Langston',
  'Rowe',
  'Maddox',
  'Harlan',
  'Prescott',
  'Ellison',
  'Vaughn',
  'Carver',
];
const DEPTH_FIRST = [
  'Avery',
  'Bryce',
  'Cedric',
  'Desmond',
  'Elias',
  'Gavin',
  'Jonah',
  'Kendrick',
  'Landon',
  'Miles',
  'Quincy',
  'Roman',
  'Silas',
  'Terrence',
  'Wesley',
  'Zaire',
];
const DEPTH_LAST = [
  'Barrett',
  'Caldwell',
  'Dunlap',
  'Everett',
  'Foster',
  'Griffin',
  'Hampton',
  'Jefferson',
  'Keller',
  'Lawson',
  'Monroe',
  'Norris',
  'Porter',
  'Sutton',
  'Turner',
  'Wallace',
];

const pick = (
  values: readonly string[],
  key: unknown,
  salt: string,
): string => {
  const hex = hashCanonical([salt, key]).slice(0, 8);
  return values[Number.parseInt(hex, 16) % values.length]!;
};

const parts = (name: string): readonly string[] =>
  normalizeDisplayName(name).split(' ');
const capitalize = (value: string): string =>
  value.length === 0 ? value : value[0]!.toUpperCase() + value.slice(1);
const echoFirst = (value: string): string => {
  const p = parts(value)[0] ?? 'Dane';
  const stem = p.slice(0, Math.max(2, Math.ceil(p.length * 0.55)));
  return capitalize(`${stem}${p.length % 2 === 0 ? 'en' : 'el'}`);
};
const echoLast = (value: string): string => {
  const p = parts(value).at(-1) ?? 'Mayes';
  const stem = p.slice(0, Math.max(2, Math.ceil(p.length * 0.5)));
  return capitalize(`${stem}${p.endsWith('s') ? 'on' : 'es'}`);
};

export const similarityBasisPoints = (a: string, b: string): number => {
  const x = normalizeDisplayName(a);
  const y = normalizeDisplayName(b);
  const max = Math.max(x.length, y.length);
  if (max === 0) return 10_000;
  const dp = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i += 1) {
    let prev = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= y.length; j += 1) {
      const old = dp[j]!;
      dp[j] = Math.min(
        dp[j]! + 1,
        dp[j - 1]! + 1,
        prev + (x[i - 1] === y[j - 1] ? 0 : 1),
      );
      prev = old;
    }
  }
  return Math.round(((max - dp[y.length]!) * 10_000) / max);
};

export const fictionalNameFor = (
  referenceName: string,
  tier: FictionalNameTier,
  stableKey: string,
): { displayName: string; strategy: NameEchoStrategy } => {
  if (tier === 'cornerstone')
    return {
      displayName: `${echoFirst(referenceName)} ${echoLast(referenceName)}`,
      strategy: 'cornerstone_both',
    };
  if (tier === 'starter')
    return {
      displayName: `${echoFirst(referenceName)} ${pick(LAST, stableKey, 'starter-last')}`,
      strategy: 'starter_cadence',
    };
  return {
    displayName: `${pick(DEPTH_FIRST, stableKey, 'depth-first')} ${pick(DEPTH_LAST, stableKey, 'depth-last')}`,
    strategy: 'depth_independent',
  };
};
