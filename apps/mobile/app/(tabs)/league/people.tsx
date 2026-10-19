import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';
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

export default function PeopleRoute() {
  const product = useProduct();
  const room = product.staffRoom();
  return (
    <Screen
      title="People"
      subtitle="People the organization can legitimately place in context"
    >
      <LeagueAreaNav active="People" />
      <StatusLine
        tone="neutral"
        label="A league-wide people directory is not supported by the accepted public data yet. Your organization’s visible staff are available below; rival-private staff information stays private."
      />
      <SectionHeader
        title="Organization staff"
        detail={`${room?.people.length ?? 0}`}
      />
      {room === null || room.people.length === 0 ? (
        <Txt tone="dim">No organization staff are available.</Txt>
      ) : (
        room.people.map((person) => (
          <Pressable
            key={person.personId}
            accessibilityRole="button"
            onPress={() => {
              const prior =
                restoreLeagueState(leagueNavigationMemory, 'league')?.state ??
                DEFAULT_LEAGUE_STATE;
              saveLeagueState(
                leagueNavigationMemory,
                'league',
                {
                  ...prior,
                  activeDestination: 'people',
                  personId: person.personId,
                },
                0,
              );
              router.push(`/(tabs)/league/person/${person.personId}` as Href);
            }}
            style={{
              minHeight: tokens.touch.min,
              justifyContent: 'center',
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
            }}
          >
            <Txt style={{ fontWeight: '700' }}>{person.name}</Txt>
            <Txt tone="dim">
              {person.currentRoles.map((role) => role.title).join(' · ') ||
                'No current role'}
            </Txt>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
