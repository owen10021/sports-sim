import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';
import {
  DEFAULT_LEAGUE_STATE,
  leagueNavigationMemory,
  restoreLeagueState,
  saveLeagueState,
} from '../../../src/league/leagueController';
import { useProduct } from '../../../src/product/ProductProvider';

export default function HistoryRoute() {
  const product = useProduct();
  const index = product.historyIndex();
  const remembered = restoreLeagueState(leagueNavigationMemory, 'league')?.state
    .season;
  const recordedSeasons = index?.seasons ?? [];
  const selected =
    remembered !== null &&
    remembered !== undefined &&
    recordedSeasons.some((item) => item.season === remembered)
      ? remembered
      : (recordedSeasons[0]?.season ?? null);
  const totalGames = recordedSeasons.reduce(
    (sum, season) => sum + season.games,
    0,
  );

  const openSeason = (season: number) => {
    const prior =
      restoreLeagueState(leagueNavigationMemory, 'league')?.state ??
      DEFAULT_LEAGUE_STATE;
    saveLeagueState(
      leagueNavigationMemory,
      'league',
      { ...prior, activeDestination: 'history', season },
      0,
    );
    router.push(`/(tabs)/league/season/${season}` as Href);
  };

  return (
    <Screen>
      <LeagueShellHeader active="History" />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">History</Txt>
        <Txt variant="caption" tone="dim">
          {recordedSeasons.length} season
          {recordedSeasons.length === 1 ? '' : 's'}
          {totalGames > 0 ? ` · ${totalGames} games` : ''}
        </Txt>
      </View>

      {index === null || recordedSeasons.length === 0 ? (
        <Txt tone="dim">No season history yet.</Txt>
      ) : (
        recordedSeasons.map((summary) => (
          <Pressable
            key={summary.season}
            accessibilityRole="button"
            accessibilityLabel={`${summary.season} season. ${summary.games} games, ${summary.transactions} transactions, ${summary.draftSelections} draft selections, ${summary.staffRoleChanges} staff role changes.`}
            onPress={() => openSeason(summary.season)}
            style={({ pressed }) => ({
              minHeight: 74,
              justifyContent: 'center',
              paddingVertical: tokens.space.sm,
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Txt variant="title">{summary.season}</Txt>
              {summary.season === selected ? (
                <Txt variant="caption" tone="accent">
                  Last viewed
                </Txt>
              ) : null}
            </View>
            <Txt variant="caption" tone="dim">
              {summary.games} games · {summary.transactions} moves ·{' '}
              {summary.draftSelections} picks · {summary.staffRoleChanges} staff
              changes
            </Txt>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
