import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

type Report = {
  summary: {
    capabilityBlocked: number;
    pureLegacyProration: number;
    pureOtherBonus: number;
    consequentialOptionOrVoid: number;
  };
  reasonSetCounts: readonly { reasonSet: string; count: number }[];
};

describe('R2A V44 capability topology receipt', () => {
  it('pins the remaining blocker topology before any further simplification', () => {
    const path = resolve(
      process.cwd(),
      'packages/reference-data/data/2026-preseason/contract-capability-topology-v44.json',
    );
    const report = JSON.parse(readFileSync(path, 'utf8')) as Report;
    expect(report.summary).toEqual({
      capabilityBlocked: 380,
      pureLegacyProration: 115,
      pureOtherBonus: 35,
      consequentialOptionOrVoid: 221,
    });
    expect(
      report.reasonSetCounts.reduce((sum, row) => sum + row.count, 0),
    ).toBe(380);
  });
});
