import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { tokens } from '../../../src/design/tokens';
import { ProductionClubMark } from '../../../src/identity/ProductionClubMark';
import { clubIdentityForOrganization } from '../../../src/identity/clubIdentity';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';
import {
  DEFAULT_LEAGUE_STATE,
  leagueNavigationMemory,
  restoreLeagueState,
  saveLeagueState,
} from '../../../src/league/leagueController';
import { useProduct } from '../../../src/product/ProductProvider';

export default function TeamsRoute() {
  const product = useProduct();
  const organizations = product.directory?.organizations ?? [];
  return (
    <Screen>
      <LeagueShellHeader active="Teams" />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">Teams</Txt>
        <Txt variant="caption" tone="dim">
          {organizations.length} clubs
        </Txt>
      </View>
      {organizations.length === 0 ? (
        <Txt tone="dim">No clubs available.</Txt>
      ) : (
        organizations.map((organization) => {
          const clubIdentity = clubIdentityForOrganization(
            organization.organizationId,
          );
          return (
            <Pressable
              key={organization.organizationId}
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
                    activeDestination: 'teams',
                    organizationId: organization.organizationId,
                  },
                  0,
                );
                router.push(
                  `/(tabs)/league/team/${organization.organizationId}` as Href,
                );
              }}
              style={{
                minHeight: 64,
                justifyContent: 'center',
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: tokens.space.sm,
                }}
              >
                {clubIdentity !== null ? (
                  <ProductionClubMark identity={clubIdentity} />
                ) : null}
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">
                    {footballDisplayName(organization.name)}
                  </Txt>
                  {organization.own ? (
                    <Txt variant="caption" tone="accent">
                      Your club
                    </Txt>
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}
