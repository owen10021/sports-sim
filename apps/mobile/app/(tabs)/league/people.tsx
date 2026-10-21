import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { tokens } from '../../../src/design/tokens';
import { R2A_VISUAL_IDENTITY_SEED_VERSION } from '../../../src/identity/identityConfig';
import { PersonPortrait } from '../../../src/identity/PersonPortrait';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';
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
  const people = room?.people ?? [];

  return (
    <Screen>
      <LeagueShellHeader active="People" />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">People</Txt>
        <Txt variant="caption" tone="dim">
          {people.length} staff member{people.length === 1 ? '' : 's'}
        </Txt>
      </View>

      {people.length === 0 ? (
        <Txt tone="dim">No staff available.</Txt>
      ) : (
        people.map((person) => (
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
            style={({ pressed }) => ({
              minHeight: 62,
              justifyContent: 'center',
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: tokens.space.sm,
              }}
            >
              <PersonPortrait
                personId={person.personId}
                seedVersion={R2A_VISUAL_IDENTITY_SEED_VERSION}
                affiliationKey={person.currentRoles[0]?.organizationId ?? null}
                size={42}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="bodyStrong">
                  {footballDisplayName(person.name)}
                </Txt>
                <Txt variant="caption" tone="dim">
                  {person.currentRoles
                    .map((role) => footballDisplayName(role.title))
                    .join(' · ') || 'No current role'}
                </Txt>
              </View>
            </View>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
