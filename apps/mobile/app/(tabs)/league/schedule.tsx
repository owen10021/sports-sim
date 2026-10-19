import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { LeagueAreaNav } from '../../../src/league/LeagueAreaNav';
import { useProduct } from '../../../src/product/ProductProvider';

export default function ScheduleRoute() {
  const product = useProduct();
  const week = product.leagueWeek();
  const ownOrganizationId = product.preferences?.organizationId ?? null;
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
        week.upcoming.map((fixture) => {
          const ownGame =
            fixture.homeOrganizationId === ownOrganizationId ||
            fixture.awayOrganizationId === ownOrganizationId;
          const line = `${fixture.fixtureDate} · ${fixture.awayOrganizationName} at ${fixture.homeOrganizationName}`;
          return ownGame ? (
            <Pressable
              key={fixture.fixtureId}
              accessibilityRole="button"
              accessibilityLabel={`${line}. Open Game Day.`}
              onPress={() => router.push(`/game/${fixture.fixtureId}` as Href)}
              style={({ pressed }) => ({
                minHeight: tokens.touch.min,
                justifyContent: 'center',
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Txt>{line}</Txt>
              <Txt tone="accent">Open Game Day</Txt>
            </Pressable>
          ) : (
            <Txt key={fixture.fixtureId}>{line}</Txt>
          );
        })
      )}
    </Screen>
  );
}
