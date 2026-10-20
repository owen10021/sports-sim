import { describe, expect, it } from 'vitest';
import type { PackageFTransactionFact } from '@sport-sim/sim-core';
import {
  authoritySummary,
  transactionActivityLabel,
} from '../src/league/leaguePresenter';

const transaction = (
  kind: PackageFTransactionFact['kind'],
  organizationIds: readonly string[] = [],
  playerIds: readonly string[] = [],
): PackageFTransactionFact =>
  ({
    id: 'tx-1',
    kind,
    date: '2027-01-15',
    organizationIds,
    playerIds,
    sourceRecordId: 'record-1',
  }) as unknown as PackageFTransactionFact;

describe('League human presentation', () => {
  it('collapses the complete decision-right set to Full control', () => {
    expect(
      authoritySummary([
        'propose',
        'advise',
        'approve',
        'veto',
        'execute',
        'communicate',
      ]),
    ).toBe('Full control');
  });

  it('keeps partial authority understandable without internal enum jargon', () => {
    expect(authoritySummary(['propose', 'advise'])).toBe('Propose · Advise');
  });

  it('describes a signing with known player and club names', () => {
    expect(
      transactionActivityLabel(
        transaction('contract_signed', ['org-nf'], ['player-1']),
        (id) => (id === 'org-nf' ? 'Northfield Ironmen' : null),
        (id) => (id === 'player-1' ? 'Arlo Redfern' : null),
      ),
    ).toBe('Arlo Redfern signed with Northfield Ironmen');
  });

  it('uses a truthful fallback when a transaction actor is not visible', () => {
    expect(
      transactionActivityLabel(
        transaction('contract_signed', ['org-nf'], ['player-hidden']),
        () => 'Northfield Ironmen',
        () => null,
      ),
    ).toBe('Northfield Ironmen signed a player');
  });

  it('describes trades by the visible clubs without inventing direction', () => {
    expect(
      transactionActivityLabel(
        transaction('trade_executed', ['org-a', 'org-b']),
        (id) => (id === 'org-a' ? 'Eastbrook Herons' : 'Westlake Foxes'),
        () => null,
      ),
    ).toBe('Eastbrook Herons and Westlake Foxes completed a trade');
  });
});
