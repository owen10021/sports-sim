import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { EvidenceRow } from '../../../../src/design/components/EvidenceRow';
import { Screen } from '../../../../src/design/components/Screen';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { Txt } from '../../../../src/design/components/Txt';
import { footballDisplayName } from '../../../../src/design/footballLanguage';
import { formatSimDate } from '../../../../src/design/formatters';
import { tokens } from '../../../../src/design/tokens';
import { ProductionClubMark } from '../../../../src/identity/ProductionClubMark';
import { clubIdentityForOrganization } from '../../../../src/identity/clubIdentity';
import { LeagueDetailHeader } from '../../../../src/league/LeagueDetailHeader';
import {
  seasonFromDate,
  standingsFromSeason,
} from '../../../../src/league/leaguePresenter';
import { useProduct } from '../../../../src/product/ProductProvider';

function SectionTitle({ title, detail }: { title: string; detail?: string }) {
  return (
    <View
      style={{
        paddingTop: tokens.space.md,
        paddingBottom: tokens.space.xs,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      <Txt variant="title">{title}</Txt>
      {detail ? (
        <Txt variant="caption" tone="dim">
          {detail}
        </Txt>
      ) : null}
    </View>
  );
}

export default function LeagueTeamRoute() {
  const params = useLocalSearchParams<{ organizationId?: string | string[] }>();
  const product = useProduct();
  const organizationId = Array.isArray(params.organizationId)
    ? params.organizationId[0]
    : params.organizationId;
  const organization = product.directory?.organizations.find(
    (item) => item.organizationId === organizationId,
  );
  const season = seasonFromDate(product.view?.simDate);
  const history = season === null ? null : product.seasonHistory(season);
  const standing =
    history === null || organizationId === undefined
      ? null
      : (standingsFromSeason(
          history,
          product.directory?.organizations ?? [],
        ).find((row) => row.organizationId === organizationId) ?? null);
  const ownId = product.preferences?.organizationId ?? null;
  const rivalry =
    organizationId === undefined || ownId === null || organizationId === ownId
      ? null
      : product.rivalryHistory(ownId, organizationId);

  if (organization === undefined) {
    return (
      <Screen title="Team">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ Teams</Txt>
        </Pressable>
        <StatusLine
          tone="warning"
          label="This team isn't in the league directory."
        />
      </Screen>
    );
  }

  const name = footballDisplayName(organization.name);
  const clubIdentity = clubIdentityForOrganization(organization.organizationId);
  const record =
    standing === null
      ? '—'
      : `${standing.wins}-${standing.losses}${standing.ties > 0 ? `-${standing.ties}` : ''}`;

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to Teams"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ Teams</Txt>
      </Pressable>

      {clubIdentity !== null ? (
        <View
          style={{ marginTop: tokens.space.sm, marginBottom: tokens.space.xs }}
        >
          <ProductionClubMark identity={clubIdentity} size={64} />
        </View>
      ) : null}

      <LeagueDetailHeader
        title={name}
        detail={organization.own ? 'Your club' : 'League club'}
        facts={[
          { label: 'Record', value: record },
          { label: 'Season', value: season === null ? '—' : String(season) },
        ]}
      />

      <SectionTitle title="This season" />
      {standing === null ? (
        <Txt tone="dim">No games yet.</Txt>
      ) : (
        <>
          <EvidenceRow label="Record" value={record} />
          <EvidenceRow
            label="Points"
            value={`${standing.pointsFor} for · ${standing.pointsAgainst} against`}
          />
        </>
      )}

      {rivalry !== null ? (
        <>
          <SectionTitle
            title="Head-to-head"
            detail={`${rivalry.meetings.length} meeting${rivalry.meetings.length === 1 ? '' : 's'}`}
          />
          <EvidenceRow
            label="Series"
            value={`${rivalry.organizationAWins}-${rivalry.organizationBWins}${rivalry.ties > 0 ? `-${rivalry.ties}` : ''}`}
          />
          {rivalry.meetings
            .slice(-5)
            .reverse()
            .map((game) => (
              <View
                key={game.gameId}
                style={{
                  paddingVertical: tokens.space.xs,
                  borderBottomWidth: tokens.hairlineWidth,
                  borderBottomColor: tokens.color.hairline,
                }}
              >
                <Txt variant="bodyStrong">
                  {footballDisplayName(game.awayOrganizationName)}{' '}
                  {game.awayScore} ·{' '}
                  {footballDisplayName(game.homeOrganizationName)}{' '}
                  {game.homeScore}
                </Txt>
                <Txt variant="caption" tone="dim">
                  {formatSimDate(game.playedAt, 'short')}
                </Txt>
              </View>
            ))}
        </>
      ) : null}
    </Screen>
  );
}
