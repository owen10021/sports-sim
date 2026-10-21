import type { ReferenceMembershipStatus } from './types';

export type ParsedTransactionParticipant = {
  readonly displayName: string;
  readonly position: string;
};

export type ParsedTransactionEndpoint =
  | null
  | {
      readonly club: 'source_team';
      readonly status: ReferenceMembershipStatus;
    }
  | {
      readonly club: 'named_destination';
      readonly status: ReferenceMembershipStatus;
      readonly destinationTeam: string;
    };

export type ParsedRosterMembershipAction = {
  readonly kind: 'membership_change';
  readonly rawClause: string;
  readonly action:
    | 'sign'
    | 'waive'
    | 'release'
    | 'release_from_reserve'
    | 'place_reserve'
    | 'revert_reserve'
    | 'claim'
    | 'activate'
    | 'trade';
  readonly participants: readonly ParsedTransactionParticipant[];
  readonly before: ParsedTransactionEndpoint;
  readonly after: ParsedTransactionEndpoint;
};

export type ParsedRosterTransactionClause =
  | ParsedRosterMembershipAction
  | {
      readonly kind: 'membership_unchanged';
      readonly rawClause: string;
      readonly reason: 'contract_extension';
    }
  | {
      readonly kind: 'unsupported';
      readonly rawClause: string;
      readonly reason:
        | 'unsupported_transaction_language'
        | 'unsupported_participant_language'
        | 'unsupported_activation_source';
    };

const ACTION_VERBS =
  'Waived\\/injured|Waived|Released|Signed|Placed|Reverted|Claimed|Activated|Reinstated|Traded|Agreed';
const ACTION_PREFIX = new RegExp(`^(${ACTION_VERBS})\\s+`, 'i');
const POSITION_BASES = [
  'QB',
  'RB',
  'FB',
  'WR',
  'TE',
  'OT',
  'RT',
  'LT',
  'T/G',
  'T',
  'G',
  'C',
  'OL',
  'DE',
  'DT',
  'DL',
  'LB',
  'OLB',
  'ILB',
  'CB',
  'DB',
  'S',
  'K',
  'P',
  'LS',
] as const;
const POSITION_PATTERN = `(?:${POSITION_BASES.join('|')})(?:s)?`;
const GROUP_BOUNDARY = new RegExp(
  `(?:,\\s*|\\s+and\\s+)(?=${POSITION_PATTERN}\\s+)`,
  'i',
);
const GROUP_PATTERN = new RegExp(`^(${POSITION_PATTERN})\\s+(.+)$`, 'i');
const POSITION_SET = new Set<string>(POSITION_BASES);

const stripTerminalPeriod = (value: string): string =>
  value
    .trim()
    .replace(/\s*\.\s*$/, '')
    .trim();

const normalizedPosition = (value: string): string | null => {
  const upper = value.toUpperCase();
  if (upper === 'T/G') return 'OL';
  if (POSITION_SET.has(upper)) return upper;
  if (upper.endsWith('S') && POSITION_SET.has(upper.slice(0, -1))) {
    return upper.slice(0, -1);
  }
  return null;
};

const parseParticipants = (
  value: string,
): readonly ParsedTransactionParticipant[] | null => {
  const groups = value.split(GROUP_BOUNDARY).map((part) => part.trim());
  const participants: ParsedTransactionParticipant[] = [];

  for (const group of groups) {
    const match = group.match(GROUP_PATTERN);
    if (match === null) return null;
    const position = normalizedPosition(match[1]!);
    if (position === null) return null;
    const names = match[2]!
      .replace(/\s*\(injured\)\s*$/i, '')
      .split(/\s*,\s*|\s+and\s+/i)
      .map((name) => name.trim())
      .filter(Boolean);
    if (names.length === 0 || names.some((name) => !/\s/.test(name))) {
      return null;
    }
    for (const displayName of names) {
      participants.push({ displayName, position });
    }
  }

  return participants.length > 0 ? participants : null;
};

const membershipChange = (
  rawClause: string,
  action: ParsedRosterMembershipAction['action'],
  participantText: string,
  before: ParsedTransactionEndpoint,
  after: ParsedTransactionEndpoint,
): ParsedRosterTransactionClause => {
  const participants = parseParticipants(participantText);
  return participants === null
    ? {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_participant_language',
      }
    : {
        kind: 'membership_change',
        rawClause,
        action,
        participants,
        before,
        after,
      };
};

export const splitRosterTransactionDescription = (
  description: string,
): readonly string[] =>
  stripTerminalPeriod(description)
    .split(new RegExp(`\\.\\s+(?=(?:${ACTION_VERBS})\\b)`, 'gi'))
    .map((clause) => stripTerminalPeriod(clause))
    .filter(Boolean);

export const parseRosterTransactionClause = (
  input: string,
): ParsedRosterTransactionClause => {
  const rawClause = stripTerminalPeriod(input);
  const actionMatch = rawClause.match(ACTION_PREFIX);
  if (actionMatch === null) {
    return {
      kind: 'unsupported',
      rawClause,
      reason: 'unsupported_transaction_language',
    };
  }

  const verb = actionMatch[1]!.toLowerCase();
  let body = rawClause.slice(actionMatch[0].length).trim();

  if (verb === 'signed' && /\bcontract extension\b/i.test(body)) {
    return {
      kind: 'membership_unchanged',
      rawClause,
      reason: 'contract_extension',
    };
  }

  if (verb === 'signed') {
    body = body
      .replace(/\s+to (?:a|an) .+?\bcontract$/i, '')
      .replace(/\s+to a contract$/i, '')
      .replace(/\s+to contracts?$/i, '')
      .trim();
    return membershipChange(rawClause, 'sign', body, null, {
      club: 'source_team',
      status: 'active',
    });
  }

  if (verb === 'waived' || verb === 'waived/injured') {
    body = body
      .replace(/\s+with an injury (?:settlement|designation)$/i, '')
      .replace(/\s*\(injured\)\s*$/i, '')
      .trim();
    return membershipChange(
      rawClause,
      'waive',
      body,
      { club: 'source_team', status: 'active' },
      null,
    );
  }

  if (verb === 'released') {
    const fromReserve = /\s+from injured reserve(?: with a settlement)?$/i.test(
      body,
    );
    body = body
      .replace(/\s+from injured reserve(?: with a settlement)?$/i, '')
      .replace(/\s+with an injury settlement$/i, '')
      .trim();
    return membershipChange(
      rawClause,
      fromReserve ? 'release_from_reserve' : 'release',
      body,
      {
        club: 'source_team',
        status: fromReserve ? 'reserve' : 'active',
      },
      null,
    );
  }

  if (verb === 'placed') {
    const reservePattern =
      /\s+on (?:injured reserve|the reserve\/(?:retire|retired) list|the retired list)(?:, ending his season)?$/i;
    if (!reservePattern.test(body)) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_transaction_language',
      };
    }
    body = body.replace(reservePattern, '').trim();
    return membershipChange(
      rawClause,
      'place_reserve',
      body,
      { club: 'source_team', status: 'active' },
      { club: 'source_team', status: 'reserve' },
    );
  }

  if (verb === 'reverted') {
    const reservePattern =
      /\s+to injured reserve(?: after (?:clearing waivers|they cleared waivers))?$/i;
    if (!reservePattern.test(body)) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_transaction_language',
      };
    }
    body = body.replace(reservePattern, '').trim();
    return membershipChange(rawClause, 'revert_reserve', body, null, {
      club: 'source_team',
      status: 'reserve',
    });
  }

  if (verb === 'claimed') {
    const claimSourcePhrase = new RegExp(
      `\\s+off waive(?:rs|s) from .+?(?=\\s+and\\s+${POSITION_PATTERN}\\s+|$)`,
      'gi',
    );
    if (!/\s+off waive(?:rs|s) from /i.test(body)) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_transaction_language',
      };
    }
    body = body.replace(claimSourcePhrase, '').trim();
    return membershipChange(rawClause, 'claim', body, null, {
      club: 'source_team',
      status: 'active',
    });
  }

  if (verb === 'activated' || verb === 'reinstated') {
    const sourceStatus: ReferenceMembershipStatus | null = /\bPUP\b/i.test(body)
      ? 'pup'
      : /\b(?:NFI|non-football injury)\b/i.test(body)
        ? 'nfi'
        : null;
    if (sourceStatus === null) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_activation_source',
      };
    }
    body = body
      .replace(/\s+from (?:the )?(?:active\/)?PUP list$/i, '')
      .replace(/\s+from (?:the )?(?:active\/)?non-football injury list$/i, '')
      .replace(/\s+from (?:the )?NFI list$/i, '')
      .trim();
    return membershipChange(
      rawClause,
      'activate',
      body,
      { club: 'source_team', status: sourceStatus },
      { club: 'source_team', status: 'active' },
    );
  }

  if (verb === 'traded') {
    const tradeMatch = body.match(
      /^(.+?)\s+and a \d{4} .+? draft pick to (.+?) in exchange for /i,
    );
    if (tradeMatch === null) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_transaction_language',
      };
    }
    return membershipChange(
      rawClause,
      'trade',
      tradeMatch[1]!.trim(),
      { club: 'source_team', status: 'active' },
      {
        club: 'named_destination',
        status: 'active',
        destinationTeam: tradeMatch[2]!.trim(),
      },
    );
  }

  return {
    kind: 'unsupported',
    rawClause,
    reason: 'unsupported_transaction_language',
  };
};
