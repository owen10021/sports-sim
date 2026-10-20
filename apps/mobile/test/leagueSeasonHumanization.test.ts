import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  join(__dirname, '..', 'app/(tabs)/league/season/[season].tsx'),
  'utf8',
);

describe('League season history presentation', () => {
  it('uses identifiable transaction activity instead of raw transaction kinds', () => {
    expect(source).toContain('transactionActivityLabel');
    expect(source).not.toContain(
      '<Txt variant="bodyStrong">{transactionLabel(transaction)}</Txt>',
    );
  });

  it('cleans synthetic suffixes from visible player and staff names', () => {
    expect(source).toContain('footballDisplayName');
    expect(source).toContain('footballDisplayName(profile.snapshot.name)');
    expect(source).toContain('footballDisplayName(role.personName)');
  });
});
