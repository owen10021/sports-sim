import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { LeagueAreaNav } from '../../../src/league/LeagueAreaNav';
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
    <Screen
      title="History"
      subtitle="The universe you created stays easy to revisit"
    >
      <LeagueAreaNav active="History" />
      {index === null || recordedSeasons.length === 0 ? (
        <StatusLine
          tone="neutral"
          label="No season has retained historical material yet. Empty years are not fabricated."
        />
      ) : (
        <>
          <SectionHeader
            title="Recorded seasons"
            detail={`${recordedSeasons.length}`}
          />
          {recordedSeasons.map((summary) => (
            <Pressable
              key={summary.season}
              accessibilityRole="button"
              accessibilityLabel={`${summary.season} season. ${summary.games} games, ${summary.transactions} transactions, ${summary.draftSelections} draft selections, ${summary.staffRoleChanges} staff role changes.`}
              onPress={() => openSeason(summary.season)}
              style={({ pressed }) => ({
                minHeight: 64,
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
                }}
              >
                <Txt variant="title">{summary.season}</Txt>
                {summary.season === selected && (
                  <Txt tone="accent">Last viewed</Txt>
                )}
              </View>
              <Txt tone="dim">
                {summary.games} games · {summary.transactions} transactions ·{' '}
                {summary.draftSelections} draft selections ·{' '}
                {summary.staffRoleChanges} staff changes
              </Txt>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}
