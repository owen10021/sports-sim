import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  runPackageFScenario,
  type PackageFScenarioResult,
} from '../src/packageFScenarioRun';

const frozenV2 = JSON.parse(
  readFileSync(
    join(
      __dirname,
      '..',
      '..',
      '..',
      'fixtures',
      'golden',
      'package-f-golden-v2.json',
    ),
    'utf8',
  ),
) as PackageFScenarioResult;

describe('Recovery R1 Package F parity', () => {
  it('preserves the frozen Package F authoritative and read-model identity', () => {
    const current = runPackageFScenario();

    expect(current.authoritative).toEqual(frozenV2.authoritative);
    expect(current.readModelHash).toBe(frozenV2.readModelHash);
    expect(current.readModelHashes).toEqual(frozenV2.readModelHashes);
    expect(current.presentation).toEqual(frozenV2.presentation);
    expect(current.evidence).toEqual(frozenV2.evidence);
  }, 15_000);
});
