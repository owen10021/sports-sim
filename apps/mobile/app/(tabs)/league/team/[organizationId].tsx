import { router, useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';
import { EvidenceRow } from '../../../../src/design/components/EvidenceRow';
import { Screen } from '../../../../src/design/components/Screen';
import { SectionHeader } from '../../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { Txt } from '../../../../src/design/components/Txt';
import { tokens } from '../../../../src/design/tokens';
import {
  seasonFromDate,
  standingsFromSeason,
} from '../../../../src/league/leaguePresenter';
import { useProduct } from '../../../../src/product/ProductProvider';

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
      <Screen title="Team" subtitle="Public team context unavailable">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ Back to Teams</Txt>
        </Pressable>
        <StatusLine
          tone="warning"
          label="This organization is no longer present in the public league directory."
        />
      </Screen>
    );
  }

  return (
    <Screen
      title={organization.name}
      subtitle={organization.own ? 'Your organization' : 'League organization'}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ Back to Teams</Txt>
      </Pressable>
      <SectionHeader
        title="Current season"
        detail={season === null ? undefined : String(season)}
      />
      {standing === null ? (
        <Txt tone="dim">No current-season record can be derived yet.</Txt>
      ) : (
        <>
          <EvidenceRow
            label="Record"
            value={`${standing.wins}-${standing.losses}${standing.ties > 0 ? `-${standing.ties}` : ''}`}
          />
          <EvidenceRow
            label="Points"
            value={`${standing.pointsFor} for · ${standing.pointsAgainst} against`}
          />
        </>
      )}
      {rivalry !== null && (
        <>
          <SectionHeader
            title="History against your club"
            detail={`${rivalry.meetings.length} recorded meetings`}
          />
          <EvidenceRow
            label="Series"
            value={`${rivalry.organizationAWins}-${rivalry.organizationBWins}${rivalry.ties > 0 ? `-${rivalry.ties}` : ''}`}
            basis="Derived from retained game results only"
          />
          {rivalry.meetings
            .slice(-5)
            .reverse()
            .map((game) => (
              <Txt key={game.gameId}>
                {game.playedAt} · {game.awayOrganizationName} {game.awayScore} ·{' '}
                {game.homeOrganizationName} {game.homeScore}
              </Txt>
            ))}
        </>
      )}
    </Screen>
  );
}
