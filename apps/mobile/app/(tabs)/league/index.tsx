import { View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { tokens } from '../../../src/design/tokens';
import {
  LeagueStandingsPanel,
  LeagueWeekPanel,
  deriveLeagueStandings,
} from '../../../src/league/LeagueDashboard';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';
import { useProduct } from '../../../src/product/ProductProvider';

export default function LeagueRoute() {
  const product = useProduct();
  const week = product.leagueWeek();
  const directory = product.directory;
  const preferences = product.preferences;

  if (week === null || directory === null || preferences === null)
    return (
      <Screen>
        <StatusLine tone="neutral" label="League data is loading." />
      </Screen>
    );

  const season = Number(week.meta.asOf.slice(0, 4));
  const seasonHistory = product.seasonHistory(season);
  if (seasonHistory === null)
    return (
      <Screen>
        <StatusLine tone="neutral" label="Season data is loading." />
      </Screen>
    );

  const standings = deriveLeagueStandings(
    directory.organizations,
    seasonHistory.games,
  );
  const own = standings.find(
    (row) => row.organizationId === preferences.organizationId,
  );
  const ownDirectory = directory.organizations.find(
    (organization) =>
      organization.organizationId === preferences.organizationId,
  );
  const next =
    week.upcoming.find(
      (fixture) =>
        fixture.homeOrganizationId === preferences.organizationId ||
        fixture.awayOrganizationId === preferences.organizationId,
    ) ??
    week.upcoming[0] ??
    null;
  const nextOpponent =
    next === null
      ? null
      : next.homeOrganizationId === preferences.organizationId
        ? `vs ${footballDisplayName(next.awayOrganizationName)}`
        : next.awayOrganizationId === preferences.organizationId
          ? `at ${footballDisplayName(next.homeOrganizationName)}`
          : `${footballDisplayName(next.awayOrganizationName)} at ${footballDisplayName(next.homeOrganizationName)}`;
  const record = own
    ? `${own.wins}-${own.losses}${own.ties > 0 ? `-${own.ties}` : ''}`
    : '0-0';

  return (
    <Screen>
      <View style={{ gap: tokens.space.lg }}>
        <LeagueShellHeader active="Overview" />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: tokens.space.sm,
            borderBottomWidth: tokens.hairlineWidth,
            borderBottomColor: tokens.color.hairline,
          }}
        >
          <View style={{ flex: 1 }}>
            <Txt variant="overline" tone="dim">
              {footballDisplayName(
                ownDirectory?.name ?? 'Your club',
              ).toUpperCase()}
            </Txt>
            <Txt variant="headline">{record}</Txt>
          </View>
          <View style={{ maxWidth: 190, alignItems: 'flex-end' }}>
            <Txt variant="overline" tone="dim">
              NEXT
            </Txt>
            <Txt variant="bodyStrong" numberOfLines={1}>
              {nextOpponent ?? 'Schedule TBD'}
            </Txt>
          </View>
        </View>

        <LeagueStandingsPanel
          rows={standings}
          ownOrganizationId={preferences.organizationId}
        />

        <LeagueWeekPanel
          results={week.results}
          upcoming={week.upcoming}
          transactions={week.transactions}
        />
      </View>
    </Screen>
  );
}
