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
    | 'sign_practice_squad'
    | 'promote_practice_squad'
    | 'waive'
    | 'release'
    | 'release_from_reserve'
    | 'release_practice_squad'
    | 'place_reserve'
    | 'place_exempt'
    | 'place_practice_squad_reserve'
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
  'Waived\\/injured|Waived|Released|Re-signed|Signed|Placed|Reverted|Claimed|Activated|Reinstated|Traded|Acquired|Agreed';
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
  'EDGE',
  'DT',
  'NT',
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
    if (
      names.length === 0 ||
      names.some((name) => !/\s/.test(name) || /\bdraft pick\b/i.test(name))
    ) {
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

  if (
    (verb === 'signed' || verb === 're-signed' || verb === 'agreed') &&
    /\bcontract extension\b/i.test(body)
  ) {
    return {
      kind: 'membership_unchanged',
      rawClause,
      reason: 'contract_extension',
    };
  }

  if (verb === 'signed' || verb === 're-signed') {
    if (/\s+from the practice squad to the active roster$/i.test(body)) {
      body = body
        .replace(/\s+from the practice squad to the active roster$/i, '')
        .trim();
      return membershipChange(
        rawClause,
        'promote_practice_squad',
        body,
        { club: 'source_team', status: 'practice_squad' },
        { club: 'source_team', status: 'active' },
      );
    }

    if (/\s+to (?:the )?practice squad$/i.test(body)) {
      body = body.replace(/\s+to (?:the )?practice squad$/i, '').trim();
      return membershipChange(rawClause, 'sign_practice_squad', body, null, {
        club: 'source_team',
        status: 'practice_squad',
      });
    }

    body = body
      .replace(/\s+to (?:the )?(?:53-man|active) roster$/i, '')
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
    const mixedReserveStatePattern = new RegExp(
      `\\s+from injured reserve(?: with (?:(?:a )?settlement|(?:an? )?injury settlement))?(?:,\\s*|\\s+and\\s+)${POSITION_PATTERN}\\s+`,
      'i',
    );
    if (mixedReserveStatePattern.test(body)) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_transaction_language',
      };
    }

    const fromReserve =
      /\s+from injured reserve(?: with (?:(?:a )?settlement|(?:an? )?injury settlement))?$/i.test(
        body,
      );
    body = body
      .replace(
        /\s+from injured reserve(?: with (?:(?:a )?settlement|(?:an? )?injury settlement))?$/i,
        '',
      )
      .replace(/\s+with (?:an? )?injury settlements?$/i, '')
      .replace(/\s+with an injury designation$/i, '')
      .replace(/\s*\(injured\)\s*$/i, '')
      .trim();
    return membershipChange(
      rawClause,
      fromReserve ? 'release_from_reserve' : 'waive',
      body,
      {
        club: 'source_team',
        status: fromReserve ? 'reserve' : 'active',
      },
      null,
    );
  }

  if (verb === 'released') {
    const fromPracticeSquad = /\s+from the practice squad$/i.test(body);
    const fromReserve =
      /\s+from injured reserve(?: with an? injury settlement| with a settlement)?$/i.test(
        body,
      );
    body = body
      .replace(/\s+from the practice squad$/i, '')
      .replace(
        /\s+from injured reserve(?: with an? injury settlement| with a settlement)?$/i,
        '',
      )
      .replace(/\s+with an injury settlement$/i, '')
      .trim();
    return membershipChange(
      rawClause,
      fromPracticeSquad
        ? 'release_practice_squad'
        : fromReserve
          ? 'release_from_reserve'
          : 'release',
      body,
      {
        club: 'source_team',
        status: fromPracticeSquad
          ? 'practice_squad'
          : fromReserve
            ? 'reserve'
            : 'active',
      },
      null,
    );
  }

  if (verb === 'placed') {
    const exemptPattern =
      /\s+on (?:the )?(?:commissioner )?exempt(?:\/left)? list$/i;
    if (exemptPattern.test(body)) {
      body = body.replace(exemptPattern, '').trim();
      return membershipChange(
        rawClause,
        'place_exempt',
        body,
        { club: 'source_team', status: 'active' },
        { club: 'source_team', status: 'exempt' },
      );
    }

    const practiceSquadReservePattern =
      /\s+on the practice squad\/injured list$/i;
    if (practiceSquadReservePattern.test(body)) {
      body = body.replace(practiceSquadReservePattern, '').trim();
      return membershipChange(
        rawClause,
        'place_practice_squad_reserve',
        body,
        { club: 'source_team', status: 'practice_squad' },
        { club: 'source_team', status: 'practice_squad_reserve' },
      );
    }

    const reservePattern =
      /\s+on (?:injured reserve|the reserve\/(?:retire|retired) list|the retired list)(?:, (?:ending his season|designated for return))?$/i;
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
      /\s+to injured reserve(?: after (?:clearing waivers|(?:he|they) cleared waivers))?$/i;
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
    const sourceTeamLookahead = `(?=(?:,\\s*|\\s+and\\s+)(?:${POSITION_PATTERN}\\s+)?|$)`;
    const explicitClaimSource = new RegExp(
      `\\s+off waive(?:rs|s) from [A-Za-z0-9.' -]+?${sourceTeamLookahead}`,
      'gi',
    );
    const abbreviatedClaimSource = new RegExp(
      `\\s+from [A-Za-z0-9.' -]+?${sourceTeamLookahead}`,
      'gi',
    );
    if (!/\s+(?:off waive(?:rs|s) )?from /i.test(body)) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_transaction_language',
      };
    }
    body = body
      .replace(explicitClaimSource, '')
      .replace(abbreviatedClaimSource, '')
      .trim();
    return membershipChange(rawClause, 'claim', body, null, {
      club: 'source_team',
      status: 'active',
    });
  }

  if (verb === 'activated' || verb === 'reinstated') {
    const sourceStatus: ReferenceMembershipStatus | null =
      /\bPUP\b|physically unable to perform/i.test(body)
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
      .replace(
        /\s+from (?:the )?(?:active\/)?physically unable to perform list$/i,
        '',
      )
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
    const compensation = body.match(/\s+(?:for|in exchange for)\s+(.+)$/i)?.[1];
    if (
      compensation !== undefined &&
      new RegExp(`(?:^|\\band\\s+)${POSITION_PATTERN}\\s+`, 'i').test(
        compensation,
      )
    ) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_transaction_language',
      };
    }

    const tradeMatch =
      body.match(
        /^(.+?)\s+and a \d{4} .+? draft pick to (.+?) in exchange for /i,
      ) ??
      body.match(/^(.+?)\s+to (.+?)(?:\s+(?:for|in exchange for)\s+.+)?$/i);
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

  if (verb === 'acquired') {
    const outgoingForPickMatch = body.match(
      new RegExp(
        `^a \\d{4} .+? draft pick from (.+?) (?:in exchange for|for) ((${POSITION_PATTERN})\\s+.+?)(?: and a \\d{4} .+? draft pick)?$`,
        'i',
      ),
    );
    if (outgoingForPickMatch !== null) {
      return membershipChange(
        rawClause,
        'trade',
        outgoingForPickMatch[2]!.trim(),
        { club: 'source_team', status: 'active' },
        {
          club: 'named_destination',
          status: 'active',
          destinationTeam: outgoingForPickMatch[1]!.trim(),
        },
      );
    }

    const acquiredMatch = body.match(
      /^(.+?)\s+from (.+?)\s+(?:for|in exchange for)\s+(.+)$/i,
    );
    if (acquiredMatch === null) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_transaction_language',
      };
    }
    if (
      new RegExp(`(?:^|\\band\\s+)${POSITION_PATTERN}\\s+`, 'i').test(
        acquiredMatch[3]!,
      )
    ) {
      return {
        kind: 'unsupported',
        rawClause,
        reason: 'unsupported_transaction_language',
      };
    }
    const incomingPlayerText = acquiredMatch[1]!
      .replace(/\s+and a \d{4} .+? draft pick$/i, '')
      .trim();
    return membershipChange(
      rawClause,
      'trade',
      incomingPlayerText,
      {
        club: 'named_destination',
        status: 'active',
        destinationTeam: acquiredMatch[2]!.trim(),
      },
      { club: 'source_team', status: 'active' },
    );
  }

  return {
    kind: 'unsupported',
    rawClause,
    reason: 'unsupported_transaction_language',
  };
};
