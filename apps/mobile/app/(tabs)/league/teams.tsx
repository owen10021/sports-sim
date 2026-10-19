import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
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

export default function TeamsRoute() {
  const product = useProduct();
  const organizations = product.directory?.organizations ?? [];
  return (
    <Screen title="Teams" subtitle="Public league club directory">
      <LeagueAreaNav active="Teams" />
      <SectionHeader title="Clubs" detail={`${organizations.length}`} />
      {organizations.length === 0 ? (
        <Txt tone="dim">No public organization directory is available yet.</Txt>
      ) : (
        organizations.map((organization) => (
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
              minHeight: tokens.touch.min,
              justifyContent: 'center',
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
            }}
          >
            <Txt style={{ fontWeight: '700' }}>
              {organization.name}
              {organization.own ? ' · Your club' : ''}
            </Txt>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
