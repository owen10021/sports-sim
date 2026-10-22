import { describe, expect, it } from 'vitest';

import receipt from '../data/2026-preseason/udfa-guarantee-allocation-recovery.json';
import spotrac from '../data/2026-preseason/spotrac-udfa-recovery.json';

describe('UDFA guarantee allocation recovery receipt', () => {
  it('freezes exact signing/base guarantee allocations without changing aggregate economics', () => {
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.source.locator).toBe(
      'https://nfltraderumors.co/tennessee-titans-2026-undrafted-free-agent-guarantees/',
    );
    expect(receipt.source.htmlSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(receipt.results).toEqual([
      {
        referencePlayerId: 'gsis:00-0040919',
        displayName: 'Tyren Montgomery',
        aggregateGuarantee: 175000,
        signingBonus: 15000,
        guaranteedBaseSalary: 160000,
      },
      {
        referencePlayerId: 'gsis:00-0040920',
        displayName: 'Mani Powell',
        aggregateGuarantee: 140000,
        signingBonus: 15000,
        guaranteedBaseSalary: 125000,
      },
    ]);

    const frozen = new Map(
      spotrac.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const row of receipt.results) {
      expect(row.signingBonus + row.guaranteedBaseSalary).toBe(
        row.aggregateGuarantee,
      );
      const prior = frozen.get(row.referencePlayerId);
      expect(prior?.recovery.aggregateGuarantee).toBe(row.aggregateGuarantee);
      expect(prior?.spotracEvidence.signingBonus).toBe(row.signingBonus);
      expect(prior?.recovery.guaranteedBaseUnallocated).toBe(
        row.guaranteedBaseSalary,
      );
      expect(prior?.recovery.guaranteeAllocation).toBe(
        'base_allocation_unknown',
      );
    }
  });
});
