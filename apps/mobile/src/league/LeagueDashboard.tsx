import type {
  EntityId,
  PackageFGameResultView,
  PackageFTransactionFact,
  PackageFUpcomingFixtureView,
} from '@sport-sim/sim-core';
import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { footballDisplayName } from '../design/footballLanguage';
import { formatSimDate } from '../design/formatters';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';
import { transactionLabel } from './leaguePresenter';

const sentenceCaseTransaction = (
  transaction: PackageFTransactionFact,
): string => {
  const label = transactionLabel(transaction);
  return label.length === 0
    ? label
    : `${label.charAt(0).toUpperCase()}${label.slice(1)}`;
};

export interface LeagueStandingRow {
  readonly organizationId: EntityId;
  readonly name: string;
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
}

export function deriveLeagueStandings(
  organizations: readonly {
    readonly organizationId: EntityId;
    readonly name: string;
  }[],
  results: readonly PackageFGameResultView[],
): readonly LeagueStandingRow[] {
  const rows = new Map<EntityId, LeagueStandingRow>();
  for (const organization of organizations)
    rows.set(organization.organizationId, {
      organizationId: organization.organizationId,
      name: footballDisplayName(organization.name),
      wins: 0,
      losses: 0,
      ties: 0,
      pointsFor: 0,
      pointsAgainst: 0,
    });
  for (const game of results) {
    const home = rows.get(game.homeOrganizationId);
    const away = rows.get(game.awayOrganizationId);
    if (home) {
      rows.set(home.organizationId, {
        ...home,
        wins: home.wins + (game.homeScore > game.awayScore ? 1 : 0),
        losses: home.losses + (game.homeScore < game.awayScore ? 1 : 0),
        ties: home.ties + (game.homeScore === game.awayScore ? 1 : 0),
        pointsFor: home.pointsFor + game.homeScore,
        pointsAgainst: home.pointsAgainst + game.awayScore,
      });
    }
    if (away) {
      rows.set(away.organizationId, {
        ...away,
        wins: away.wins + (game.awayScore > game.homeScore ? 1 : 0),
        losses: away.losses + (game.awayScore < game.homeScore ? 1 : 0),
        ties: away.ties + (game.homeScore === game.awayScore ? 1 : 0),
        pointsFor: away.pointsFor + game.awayScore,
        pointsAgainst: away.pointsAgainst + game.homeScore,
      });
    }
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.wins - a.wins ||
      a.losses - b.losses ||
      b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst) ||
      a.name.localeCompare(b.name, 'en-US'),
  );
}

export function LeagueSeasonHeader({
  asOf,
  clubName,
  record,
  nextOpponent,
}: {
  readonly asOf: string;
  readonly clubName: string;
  readonly record: string;
  readonly nextOpponent: string | null;
}) {
  const theme = useTeamTheme();
  return (
    <View style={{ gap: tokens.space.sm }}>
      <View
        style={{ height: 5, borderRadius: 4, backgroundColor: theme.accent }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Txt variant="overline" tone="dim">
            LEAGUE
          </Txt>
          <Txt variant="headline">{asOf.slice(0, 4)} Season</Txt>
        </View>
        <Txt variant="bodyStrong" tone="accent">
          {formatSimDate(asOf, 'short')}
        </Txt>
      </View>
      <View
        style={{
          borderWidth: tokens.hairlineWidth,
          borderColor: tokens.color.hairline,
          padding: tokens.space.sm,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <View style={{ flex: 1 }}>
          <Txt variant="overline" tone="dim">
            {footballDisplayName(clubName).toUpperCase()}
          </Txt>
          <Txt variant="headline">{record}</Txt>
        </View>
        <View style={{ maxWidth: 180, alignItems: 'flex-end' }}>
          <Txt variant="overline" tone="dim">
            NEXT
          </Txt>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {nextOpponent ?? 'Schedule TBD'}
          </Txt>
        </View>
      </View>
    </View>
  );
}

export function LeagueStandingsPanel({
  rows,
  ownOrganizationId,
}: {
  readonly rows: readonly LeagueStandingRow[];
  readonly ownOrganizationId: EntityId;
}) {
  const theme = useTeamTheme();
  return (
    <View style={{ gap: tokens.space.xs }}>
      <Txt variant="overline" tone="dim">
        STANDINGS
      </Txt>
      <View
        style={{
          borderTopWidth: tokens.hairlineWidth,
          borderBottomWidth: tokens.hairlineWidth,
          borderTopColor: tokens.color.hairline,
          borderBottomColor: tokens.color.hairline,
        }}
      >
        {rows.map((row, index) => (
          <View
            key={row.organizationId}
            style={{
              minHeight: 44,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: tokens.space.sm,
              borderTopWidth: index === 0 ? 0 : tokens.hairlineWidth,
              borderTopColor: tokens.color.hairline,
            }}
          >
            <Txt
              variant="caption"
              tone={row.organizationId === ownOrganizationId ? 'accent' : 'dim'}
              style={{ width: 28 }}
            >
              {index + 1}
            </Txt>
            <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
              {row.name}
            </Txt>
            <Txt
              variant="bodyStrong"
              style={{
                color:
                  row.organizationId === ownOrganizationId
                    ? theme.accent
                    : tokens.color.text,
              }}
            >
              {row.wins}-{row.losses}
              {row.ties > 0 ? `-${row.ties}` : ''}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

export function LeagueWeekPanel({
  results,
  upcoming,
  transactions,
}: {
  readonly results: readonly PackageFGameResultView[];
  readonly upcoming: readonly PackageFUpcomingFixtureView[];
  readonly transactions: readonly PackageFTransactionFact[];
}) {
  const next = upcoming[0] ?? null;
  const latest = results[0] ?? null;
  return (
    <View style={{ gap: tokens.space.xs }}>
      <Txt variant="overline" tone="dim">
        LEAGUE WIRE
      </Txt>
      <View
        style={{
          borderTopWidth: tokens.hairlineWidth,
          borderBottomWidth: tokens.hairlineWidth,
          borderTopColor: tokens.color.hairline,
          borderBottomColor: tokens.color.hairline,
        }}
      >
        {latest !== null ? (
          <View style={{ padding: tokens.space.sm, gap: 2 }}>
            <Txt variant="bodyStrong">
              {footballDisplayName(latest.awayOrganizationName)}{' '}
              {latest.awayScore} {String.fromCodePoint(0xb7)}{' '}
              {footballDisplayName(latest.homeOrganizationName)}{' '}
              {latest.homeScore}
            </Txt>
            <Txt variant="caption" tone="dim">
              Final {String.fromCodePoint(0xb7)}{' '}
              {formatSimDate(latest.playedAt, 'short')}
            </Txt>
          </View>
        ) : next !== null ? (
          <View style={{ padding: tokens.space.sm, gap: 2 }}>
            <Txt variant="bodyStrong">
              {footballDisplayName(next.awayOrganizationName)} at{' '}
              {footballDisplayName(next.homeOrganizationName)}
            </Txt>
            <Txt variant="caption" tone="dim">
              {formatSimDate(next.fixtureDate, 'short')}
            </Txt>
          </View>
        ) : (
          <View style={{ padding: tokens.space.sm }}>
            <Txt variant="bodyStrong">No games on the board</Txt>
          </View>
        )}
        <View
          style={{
            padding: tokens.space.sm,
            borderTopWidth: tokens.hairlineWidth,
            borderTopColor: tokens.color.hairline,
            gap: 3,
          }}
        >
          <Txt variant="caption" tone="dim">
            Latest move
          </Txt>
          <Txt variant="footnote">
            {transactions[0]
              ? sentenceCaseTransaction(transactions[0])
              : 'No moves recorded today'}
          </Txt>
        </View>
      </View>
    </View>
  );
}

const QUICK_LINKS = [
  ['Standings', '/(tabs)/league/standings'],
  ['Schedule', '/(tabs)/league/schedule'],
  ['Scores', '/(tabs)/league/scores'],
  ['Leaders', '/(tabs)/league/leaders'],
  ['Teams', '/(tabs)/league/teams'],
  ['People', '/(tabs)/league/people'],
  ['Transactions', '/(tabs)/league/transactions'],
  ['Records', '/(tabs)/league/records'],
  ['History', '/(tabs)/league/history'],
] as const;

export function LeagueQuickNav() {
  const theme = useTeamTheme();
  return (
    <View
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space.xs }}
    >
      {QUICK_LINKS.map(([label, href]) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          onPress={() => router.push(href as Href)}
          style={({ pressed }) => ({
            minHeight: 42,
            minWidth: 104,
            flexGrow: 1,
            paddingHorizontal: tokens.space.sm,
            justifyContent: 'center',
            alignItems: 'center',
            borderRadius: 9,
            borderWidth: tokens.hairlineWidth,
            borderColor: tokens.color.hairline,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Txt
            variant="footnote"
            style={{
              color: label === 'Standings' ? theme.accent : tokens.color.text,
            }}
          >
            {label}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}
