import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { Txt } from '../../../src/design/components/Txt';
import { LeagueAreaNav } from '../../../src/league/LeagueAreaNav';
import { useProduct } from '../../../src/product/ProductProvider';

export default function ScheduleRoute() {
  const product = useProduct();
  const week = product.leagueWeek();
  return (
    <Screen
      title="Schedule"
      subtitle="Upcoming fixtures recorded by the league"
    >
      <LeagueAreaNav active="Schedule" />
      <SectionHeader
        title="Next fixtures"
        detail={`${week?.upcoming.length ?? 0}`}
      />
      {week === null || week.upcoming.length === 0 ? (
        <Txt tone="dim">No upcoming fixture is currently recorded.</Txt>
      ) : (
        week.upcoming.map((fixture) => (
          <Txt key={fixture.fixtureId}>
            {fixture.fixtureDate} · {fixture.awayOrganizationName} at{' '}
            {fixture.homeOrganizationName}
          </Txt>
        ))
      )}
    </Screen>
  );
}
