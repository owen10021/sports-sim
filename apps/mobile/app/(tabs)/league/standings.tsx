import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { LeagueAreaNav } from '../../../src/league/LeagueAreaNav';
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
  return (
    <Screen
      title="Standings"
      subtitle={season === null ? 'Current season' : `${season} season`}
    >
      <LeagueAreaNav active="Standings" />
      {history === null ? (
        <StatusLine
          tone="neutral"
          label="Standings are unavailable until season facts are available."
        />
      ) : rows.length === 0 ? (
        <Txt tone="dim">No organization standings can be derived yet.</Txt>
      ) : (
        <>
          <SectionHeader
            title="League table"
            detail={`${history.games.length} recorded games`}
          />
          {rows.map((row) => (
            <Pressable
              key={row.organizationId}
              accessibilityRole="button"
              accessibilityLabel={`${row.name}. ${row.wins} wins, ${row.losses} losses, ${row.ties} ties.`}
              onPress={() =>
                router.push(`/(tabs)/league/team/${row.organizationId}` as Href)
              }
              style={{
                minHeight: tokens.touch.min,
                justifyContent: 'center',
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                paddingVertical: tokens.space.xs,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  gap: tokens.space.sm,
                }}
              >
                <Txt style={{ fontWeight: '700', flex: 1 }}>{row.name}</Txt>
                <Txt>
                  {row.wins}-{row.losses}
                  {row.ties > 0 ? `-${row.ties}` : ''}
                </Txt>
              </View>
              <Txt tone="dim">
                PF {row.pointsFor} · PA {row.pointsAgainst} · Diff{' '}
                {row.pointsFor - row.pointsAgainst}
              </Txt>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}
