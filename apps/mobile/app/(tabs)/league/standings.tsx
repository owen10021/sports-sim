import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { tokens } from '../../../src/design/tokens';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';
import {
  seasonFromDate,
  standingsFromSeason,
} from '../../../src/league/leaguePresenter';
import { useProduct } from '../../../src/product/ProductProvider';

export default function StandingsRoute() {
  const product = useProduct();
  const season = seasonFromDate(product.view?.simDate);
  const history = season === null ? null : product.seasonHistory(season);
  const organizations = product.directory?.organizations ?? [];
  const rows =
    history === null ? [] : standingsFromSeason(history, organizations);
  const gamesPlayed = history?.games.length ?? 0;

  return (
    <Screen>
      <LeagueShellHeader active="Standings" />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">Standings</Txt>
        <Txt variant="caption" tone="dim">
          {rows.length} clubs{gamesPlayed > 0 ? ` · ${gamesPlayed} games` : ''}
        </Txt>
      </View>

      {history === null ? (
        <StatusLine tone="neutral" label="Standings are loading." />
      ) : rows.length === 0 ? (
        <Txt tone="dim">No standings yet.</Txt>
      ) : (
        rows.map((row, index) => (
          <Pressable
            key={row.organizationId}
            accessibilityRole="button"
            accessibilityLabel={`${footballDisplayName(row.name)}. ${row.wins} wins, ${row.losses} losses, ${row.ties} ties.`}
            onPress={() =>
              router.push(`/(tabs)/league/team/${row.organizationId}` as Href)
            }
            style={{
              minHeight: 54,
              justifyContent: 'center',
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
              paddingVertical: tokens.space.xs,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: tokens.space.sm,
              }}
            >
              <Txt variant="caption" tone="dim" style={{ width: 24 }}>
                {index + 1}
              </Txt>
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong">{footballDisplayName(row.name)}</Txt>
                {gamesPlayed > 0 ? (
                  <Txt variant="caption" tone="dim">
                    PF {row.pointsFor} · PA {row.pointsAgainst} ·{' '}
                    {row.pointsFor - row.pointsAgainst >= 0 ? '+' : ''}
                    {row.pointsFor - row.pointsAgainst}
                  </Txt>
                ) : null}
              </View>
              <Txt variant="bodyStrong">
                {row.wins}-{row.losses}
                {row.ties > 0 ? `-${row.ties}` : ''}
              </Txt>
            </View>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
