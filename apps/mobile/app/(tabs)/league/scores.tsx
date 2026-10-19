import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { Txt } from '../../../src/design/components/Txt';
import { LeagueAreaNav } from '../../../src/league/LeagueAreaNav';
import { useProduct } from '../../../src/product/ProductProvider';

export default function ScoresRoute() {
  const product = useProduct();
  const week = product.leagueWeek();
  return (
    <Screen title="Scores" subtitle="Recent retained game results">
      <LeagueAreaNav active="Scores" />
      <SectionHeader
        title="Recent results"
        detail={`${week?.results.length ?? 0}`}
      />
      {week === null || week.results.length === 0 ? (
        <Txt tone="dim">No resolved games are recorded yet.</Txt>
      ) : (
        week.results.map((game) => (
          <Txt key={game.gameId}>
            {game.playedAt} · {game.awayOrganizationName} {game.awayScore} ·{' '}
            {game.homeOrganizationName} {game.homeScore}
          </Txt>
        ))
      )}
    </Screen>
  );
}
