import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import receipt from '../data/2026-preseason/pup-contract-continuity.json';
import transactions from '../data/2026-preseason/transactions-2026-08-06-to-15.json';
import identityReview from '../data/2026-preseason/transaction-identity-review.json';
import v3 from '../data/2026-preseason/contract-acquisition-audit-v3.json';
import {
  isContractNeutralActivePupActivation,
  parseRosterTransactionClause,
  splitRosterTransactionDescription,
} from '../src/index';

const rawSha256 = (relative: string): string => {
  const path = fileURLToPath(new URL(relative, import.meta.url));
  return crypto
    .createHash('sha256')
    .update(fs.readFileSync(path))
    .digest('hex');
};

describe('frozen Active/PUP contract continuity receipt', () => {
  it('pins the exact source ledgers and narrow rules evidence', () => {
    expect(receipt.version).toBe(1);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.policy).toBe(
      'active_pup_activation_preserves_contract_state',
    );
    expect(receipt.transactionLedgerSha256).toBe(
      rawSha256('../data/2026-preseason/transactions-2026-08-06-to-15.json'),
    );
    expect(receipt.identityReviewSha256).toBe(
      rawSha256('../data/2026-preseason/transaction-identity-review.json'),
    );
    expect(receipt.supersededAuditSha256).toBe(
      rawSha256('../data/2026-preseason/contract-acquisition-audit-v3.json'),
    );
    expect(receipt.ruleEvidence).toEqual([
      'https://www.nfl.com/news/nfl-training-camp-roster-faqs-defining-injured-reserve-pup-list-nfi-and-more',
      'https://operations.nfl.com/media/dxfj3uak/2026-playing-rules-bylaw-and-resolution-proposals.pdf',
    ]);
  });

  it('contains exactly the five cutoff members whose only post-cutoff event is PUP to active', () => {
    expect(receipt.results.map((row) => row.referencePlayerId)).toEqual([
      'gsis:00-0030140',
      'gsis:00-0034373',
      'gsis:00-0035237',
      'gsis:00-0040731',
      'gsis:00-0040733',
    ]);

    const v3ById = new Map(
      v3.results.map((row) => [row.referencePlayerId, row]),
    );
    const identity = new Map(
      identityReview.resolutions.map((row) => [
        `${row.transactionRecordId}\0${row.participantIndex}`,
        row.referencePlayerId,
      ]),
    );

    for (const frozen of receipt.results) {
      const prior = v3ById.get(frozen.referencePlayerId);
      expect(prior).toEqual({
        referencePlayerId: frozen.referencePlayerId,
        status: 'source_blocked',
        reasons: [{ code: 'post_cutoff_contract_state_requires_rewind' }],
      });

      const record = transactions.records.find(
        (row) => row.transactionRecordId === frozen.transactionRecordId,
      );
      expect(record).toBeDefined();
      expect(record?.effectiveAt).toBe(frozen.effectiveAt);
      expect(record?.referenceClubId).toBe(frozen.referenceClubId);
      expect(record?.description).toBe(frozen.description);
      expect(record?.sourceOrder).toBe(frozen.sourceOrder);

      const events: Array<{
        before: { club: string; status: string } | null;
        after: { club: string; status: string } | null;
      }> = [];
      let participantIndex = 0;
      for (const clause of splitRosterTransactionDescription(
        record!.description,
      )) {
        const parsed = parseRosterTransactionClause(clause);
        if (parsed.kind !== 'membership_change') continue;
        for (const _participant of parsed.participants) {
          const id = identity.get(
            `${record!.transactionRecordId}\0${participantIndex}`,
          );
          if (id === frozen.referencePlayerId) {
            events.push({ before: parsed.before, after: parsed.after });
          }
          participantIndex += 1;
        }
      }
      expect(events).toEqual([{ before: frozen.before, after: frozen.after }]);
      expect(isContractNeutralActivePupActivation(events)).toBe(true);
    }
  });
});
