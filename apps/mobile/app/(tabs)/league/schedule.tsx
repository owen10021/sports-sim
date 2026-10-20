import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { formatSimDate } from '../../../src/design/formatters';
import { tokens } from '../../../src/design/tokens';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';
import { useProduct } from '../../../src/product/ProductProvider';

export default function ScheduleRoute() {
  const product = useProduct();
  const week = product.leagueWeek();
  const ownOrganizationId = product.preferences?.organizationId ?? null;
  const upcoming = week?.upcoming.length ?? 0;

  return (
    <Screen>
      <LeagueShellHeader active="Schedule" />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">Schedule</Txt>
        <Txt variant="caption" tone="dim">
          {upcoming === 1 ? '1 upcoming game' : `${upcoming} upcoming games`}
        </Txt>
      </View>

      {week === null || week.upcoming.length === 0 ? (
        <Txt tone="dim">No upcoming games.</Txt>
      ) : (
        week.upcoming.map((fixture) => {
          const ownGame =
            fixture.homeOrganizationId === ownOrganizationId ||
            fixture.awayOrganizationId === ownOrganizationId;
          const away = footballDisplayName(fixture.awayOrganizationName);
          const home = footballDisplayName(fixture.homeOrganizationName);
          const date = formatSimDate(fixture.fixtureDate, 'short');
          return (
            <Pressable
              key={fixture.fixtureId}
              accessibilityRole={ownGame ? 'button' : undefined}
              accessibilityLabel={`${date}. ${away} at ${home}.${ownGame ? ' Open Game Day.' : ''}`}
              disabled={!ownGame}
              onPress={() =>
                ownGame && router.push(`/game/${fixture.fixtureId}` as Href)
              }
              style={({ pressed }) => ({
                minHeight: 58,
                justifyContent: 'center',
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Txt variant="bodyStrong">
                {away} at {home}
              </Txt>
              <Txt variant="caption" tone={ownGame ? 'accent' : 'dim'}>
                {formatSimDate(fixture.fixtureDate, 'short')}
                {ownGame ? ' · Your game' : ''}
              </Txt>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}
