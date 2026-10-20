import { View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { formatSimDate } from '../../../src/design/formatters';
import { tokens } from '../../../src/design/tokens';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';
import { useProduct } from '../../../src/product/ProductProvider';

export default function ScoresRoute() {
  const product = useProduct();
  const week = product.leagueWeek();
  const finals = week?.results.length ?? 0;

  return (
    <Screen>
      <LeagueShellHeader active="Scores" />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">Scores</Txt>
        {finals > 0 ? (
          <Txt variant="caption" tone="dim">
            {finals} final{finals === 1 ? '' : 's'}
          </Txt>
        ) : null}
      </View>

      {week === null || week.results.length === 0 ? (
        <View style={{ paddingVertical: tokens.space.md }}>
          <Txt tone="dim">No finals yet.</Txt>
        </View>
      ) : (
        week.results.map((game) => (
          <View
            key={game.gameId}
            style={{
              paddingVertical: tokens.space.sm,
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
            }}
          >
            <Txt variant="caption" tone="dim">
              {formatSimDate(game.playedAt, 'short')}
            </Txt>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                gap: tokens.space.sm,
              }}
            >
              <Txt variant="bodyStrong" style={{ flex: 1 }}>
                {footballDisplayName(game.awayOrganizationName)}
              </Txt>
              <Txt variant="bodyStrong">{game.awayScore}</Txt>
            </View>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                gap: tokens.space.sm,
              }}
            >
              <Txt variant="bodyStrong" style={{ flex: 1 }}>
                {footballDisplayName(game.homeOrganizationName)}
              </Txt>
              <Txt variant="bodyStrong">{game.homeScore}</Txt>
            </View>
          </View>
        ))
      )}
    </Screen>
  );
}
