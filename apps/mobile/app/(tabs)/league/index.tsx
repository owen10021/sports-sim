import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { LeagueAreaNav } from '../../../src/league/LeagueAreaNav';
import { transactionLabel } from '../../../src/league/leaguePresenter';
import { useProduct } from '../../../src/product/ProductProvider';

const DESTINATIONS = [
  [
    'Standings',
    '/(tabs)/league/standings',
    'Season results distilled into wins, losses and ties.',
  ],
  ['Schedule', '/(tabs)/league/schedule', 'What is actually scheduled next.'],
  ['Scores', '/(tabs)/league/scores', 'Recent retained game results.'],
  [
    'Leaders',
    '/(tabs)/league/leaders',
    'League leader data when the accepted world supports it.',
  ],
  ['Teams', '/(tabs)/league/teams', 'Public club directory and team context.'],
  [
    'People',
    '/(tabs)/league/people',
    'Legitimately visible people and staff history.',
  ],
  [
    'Transactions',
    '/(tabs)/league/transactions',
    'Recorded public transaction history.',
  ],
  [
    'Records',
    '/(tabs)/league/records',
    'Records derivable from retained game facts.',
  ],
  ['History', '/(tabs)/league/history', 'Season-by-season universe history.'],
] as const;

export default function LeagueRoute() {
  const product = useProduct();
  const week = product.leagueWeek();
  return (
    <Screen
      title="League"
      subtitle="The universe around your organization — recorded facts, not generated story sludge."
    >
      <LeagueAreaNav active="Overview" />
      {week === null ? (
        <StatusLine
          tone="neutral"
          label="League context is unavailable until the career is ready."
        />
      ) : (
        <>
          <SectionHeader title="What changed" detail={week.meta.asOf} />
          {week.results.length === 0 && week.transactions.length === 0 ? (
            <Txt tone="dim">
              No material recorded league change needs the front page right now.
            </Txt>
          ) : (
            <View style={{ gap: tokens.space.xs }}>
              {week.results.slice(0, 4).map((game) => (
                <Txt key={game.gameId}>
                  {game.awayOrganizationName} {game.awayScore} ·{' '}
                  {game.homeOrganizationName} {game.homeScore}
                </Txt>
              ))}
              {week.transactions.slice(0, 4).map((transaction) => (
                <Txt key={transaction.id} tone="dim">
                  {transaction.date} · {transactionLabel(transaction)}
                </Txt>
              ))}
            </View>
          )}

          <SectionHeader
            title="What’s next"
            detail={`${week.upcoming.length} recorded fixtures`}
          />
          {week.upcoming.length === 0 ? (
            <Txt tone="dim">
              No upcoming fixture is currently recorded in the accepted world.
            </Txt>
          ) : (
            week.upcoming.slice(0, 5).map((fixture) => (
              <Txt key={fixture.fixtureId}>
                {fixture.fixtureDate} · {fixture.awayOrganizationName} at{' '}
                {fixture.homeOrganizationName}
              </Txt>
            ))
          )}
        </>
      )}

      <SectionHeader title="League destinations" />
      {DESTINATIONS.map(([title, href, detail]) => (
        <Pressable
          key={title}
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${detail}`}
          onPress={() => router.push(href as Href)}
          style={({ pressed }) => ({
            minHeight: 64,
            justifyContent: 'center',
            paddingVertical: tokens.space.sm,
            borderBottomWidth: tokens.hairlineWidth,
            borderBottomColor: tokens.color.hairline,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Txt variant="title">{title}</Txt>
          <Txt tone="dim">{detail}</Txt>
        </Pressable>
      ))}
    </Screen>
  );
}
