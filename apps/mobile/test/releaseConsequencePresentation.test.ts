import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = join(
  process.cwd(),
  'apps',
  'mobile',
  'app',
  '(tabs)',
  'front-office',
);
const read = (name: string): string => readFileSync(join(APP, name), 'utf8');

const HUMAN_BLOCKED_COPY =
  'The move stays blocked rather than guessing at the cap hit.';

describe('release consequence presentation', () => {
  it('explains an unrepresentable release honestly on both contract surfaces', () => {
    for (const source of [read('contracts.tsx'), read('roster-moves.tsx')]) {
      expect(source).toContain('releaseConsequencesUnavailableReason');
      expect(source).toContain(HUMAN_BLOCKED_COPY);
    }
  });
});
