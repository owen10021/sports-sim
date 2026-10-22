import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import receipt from '../data/2026-preseason/spotrac-udfa-v8-gap-recovery.json';

const sha = (relative: string): string =>
  crypto
    .createHash('sha256')
    .update(fs.readFileSync(fileURLToPath(new URL(relative, import.meta.url))))
    .digest('hex');

describe('Spotrac v8-gap UDFA recovery receipt', () => {
  it('pins the frozen source and exact five-player cohort', () => {
    expect(receipt.version).toBe(1);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.source.auditV8Sha256).toBe(
      sha('../data/2026-preseason/contract-acquisition-audit-v8.json'),
    );
    expect(receipt.summary).toEqual({
      recovered: 5,
      guaranteeAllocationResolved: 4,
      guaranteeAllocationUnresolved: 1,
    });
    expect(receipt.results.map((row) => row.referencePlayerId)).toEqual([
      'gsis:00-0040945',
      'gsis:00-0041152',
      'gsis:00-0041166',
      'gsis:00-0041187',
      'gsis:00-0041246',
    ]);
  });

  it('rewinds season economics to the Aug. 5 club rather than the later archive club', () => {
    const prentice = receipt.results.find(
      (row) => row.referencePlayerId === 'gsis:00-0041152',
    );
    expect(prentice?.referenceClubId).toBe('nfl-car');
    expect(prentice?.recovery.seasonEconomics.map((row) => row.team)).toEqual([
      'Panthers',
      'Panthers',
      'Panthers',
    ]);
  });

  it('preserves aggregate evidence and never invents unresolved base-guarantee allocation', () => {
    const brockington = receipt.results.find(
      (row) => row.referencePlayerId === 'gsis:00-0041187',
    );
    expect(brockington?.recovery.guaranteeAllocation).toBe(
      'base_allocation_unknown',
    );
    expect(brockington?.recovery.guaranteedBaseUnallocated).toBe(100_000);
    expect(
      brockington?.recovery.seasonEconomics.every(
        (row) => row.guaranteedSalary === null,
      ),
    ).toBe(true);
  });
});
