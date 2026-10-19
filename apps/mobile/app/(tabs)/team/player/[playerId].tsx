import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { EvidenceRow } from '../../../../src/design/components/EvidenceRow';
import { Screen } from '../../../../src/design/components/Screen';
import { SectionHeader } from '../../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { Txt } from '../../../../src/design/components/Txt';
import { tokens } from '../../../../src/design/tokens';
import { useProduct } from '../../../../src/product/ProductProvider';
import {
  actionVerb,
  availabilityPresentation,
  humanizeTeamValue,
  playerSnapshotLines,
} from '../../../../src/team/playerPresenter';

const money = (value: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);

export default function PlayerProfileRoute() {
  const params = useLocalSearchParams<{ playerId?: string | string[] }>();
  const product = useProduct();
  const playerId = Array.isArray(params.playerId)
    ? params.playerId[0]
    : params.playerId;
  const profile = playerId ? product.playerProfile(playerId, 'roster') : null;

  if (profile === null) {
    return (
      <Screen title="Player" subtitle="Profile unavailable">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ Back to Team</Txt>
        </Pressable>
        <StatusLine
          tone="warning"
          label="This player is no longer available in the current organization view."
        />
      </Screen>
    );
  }

  const { snapshot } = profile;
  const availability = availabilityPresentation(snapshot.availability);
  const contract = profile.contractCareer.contract;
  const latestGame = profile.football.recentGames[0] ?? null;
  const latestObservation = profile.development.observations[0] ?? null;
  const healthEpisode = profile.health?.episodes[0] ?? null;
  const report = healthEpisode?.reports[0] ?? null;
  const recommendation = healthEpisode?.recommendations[0] ?? null;
  const clearance = healthEpisode?.clearance ?? null;
  const usage = profile.health?.recentUsage[0] ?? null;

  return (
    <Screen
      title={snapshot.name}
      subtitle={`${snapshot.primaryRole} · age ${snapshot.ageYears} · ${snapshot.rosterStatus ? humanizeTeamValue(snapshot.rosterStatus) : humanizeTeamValue(snapshot.relationship)}`}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ Back to Team</Txt>
      </Pressable>

      <StatusLine tone={availability.tone} label={availability.label} />
      <SectionHeader title="GM Snapshot" />
      {playerSnapshotLines(profile).map((line) => (
        <EvidenceRow key={line.label} label={line.label} value={line.value} />
      ))}

      <SectionHeader
        title="Football"
        detail={`${profile.football.gamesPlayed} games`}
      />
      <EvidenceRow
        label="Plays"
        value={String(profile.football.totals.plays)}
      />
      <EvidenceRow
        label="Workload"
        value={`${profile.football.totals.workloadUnits} units`}
      />
      {profile.football.totals.passAttempts > 0 && (
        <EvidenceRow
          label="Passing"
          value={`${profile.football.totals.completions}/${profile.football.totals.passAttempts} · ${profile.football.totals.passingYards} yards`}
        />
      )}
      {profile.football.totals.rushAttempts > 0 && (
        <EvidenceRow
          label="Rushing"
          value={`${profile.football.totals.rushAttempts} attempts · ${profile.football.totals.rushingYards} yards`}
        />
      )}
      {profile.football.totals.targets > 0 && (
        <EvidenceRow
          label="Receiving"
          value={`${profile.football.totals.receptions}/${profile.football.totals.targets} · targets/receptions`}
        />
      )}
      {profile.football.totals.tackles > 0 && (
        <EvidenceRow
          label="Tackles"
          value={String(profile.football.totals.tackles)}
        />
      )}
      <EvidenceRow
        label="Most recent game"
        value={
          latestGame === null
            ? 'No resolved-game participation'
            : `${latestGame.plays} plays · ${latestGame.workloadUnits} workload units`
        }
        basis={latestGame?.playedAt}
      />

      <SectionHeader title="Development" />
      <EvidenceRow
        label="Latest observation"
        value={
          latestObservation === null
            ? 'No observed development evidence yet'
            : `${humanizeTeamValue(latestObservation.dimension)}: ${humanizeTeamValue(latestObservation.signal)}`
        }
        basis={
          latestObservation === null
            ? undefined
            : `${latestObservation.sourceName} · ${latestObservation.observedAt} · ${humanizeTeamValue(latestObservation.confidence)} confidence`
        }
      />
      <EvidenceRow
        label="Opportunity history"
        value={`${profile.development.allocations.length} recorded allocation${profile.development.allocations.length === 1 ? '' : 's'}`}
      />
      <EvidenceRow
        label="Scheme assignments"
        value={`${profile.development.schemeAssignments.length} recorded assignment${profile.development.schemeAssignments.length === 1 ? '' : 's'}`}
      />
      <EvidenceRow
        label="Plan objectives"
        value={`${profile.development.planObjectives.length} current/recorded objective${profile.development.planObjectives.length === 1 ? '' : 's'}`}
      />

      <SectionHeader title="Health" />
      {profile.health === null ? (
        <StatusLine
          tone="neutral"
          label="No organization-private medical view is available for this player."
        />
      ) : (
        <>
          <EvidenceRow
            label="Observation"
            value={
              report === null
                ? healthEpisode?.conditionKey
                  ? humanizeTeamValue(healthEpisode.conditionKey)
                  : 'No current report'
                : report.structuralFinding
            }
            basis={
              report === null
                ? undefined
                : `${report.evaluatorName} · ${humanizeTeamValue(report.confidence)} confidence · ${report.formedAt}`
            }
          />
          <EvidenceRow
            label="Recommendation"
            value={
              recommendation === null
                ? 'No current recommendation'
                : humanizeTeamValue(recommendation.participation)
            }
            basis={
              recommendation === null
                ? undefined
                : `${recommendation.medicalName} · ${recommendation.issuedAt}`
            }
          />
          <EvidenceRow
            label="Clearance"
            value={
              clearance === null
                ? 'No recorded clearance'
                : humanizeTeamValue(clearance.participation)
            }
            basis={
              clearance === null
                ? undefined
                : `Committed ${clearance.committedAt}`
            }
          />
          <EvidenceRow
            label="Actual recent usage"
            value={
              usage === null
                ? 'No resolved-game usage'
                : `${usage.plays} plays · ${usage.workloadUnits} workload units`
            }
            basis={usage?.playedAt}
          />
        </>
      )}

      <SectionHeader title="Contract & Career" />
      {contract === null ? (
        <EvidenceRow label="Contract" value="No current signed agreement" />
      ) : (
        <>
          <EvidenceRow
            label="Contract"
            value={`${contract.yearsRemaining} year${contract.yearsRemaining === 1 ? '' : 's'} remaining · through ${contract.finalSeason}`}
            basis={`Signed ${contract.signedAt}`}
          />
          {contract.capChargeBySeason?.map((season) => (
            <EvidenceRow
              key={season.season}
              label={`${season.season} cap charge`}
              value={money(season.amount)}
              basis="Ruleset-derived cap accounting"
            />
          ))}
        </>
      )}
      <EvidenceRow
        label="Career timeline"
        value={`${profile.history.events.length} recorded event${profile.history.events.length === 1 ? '' : 's'}`}
      />
      {profile.history.events.slice(0, 5).map((event) => (
        <EvidenceRow
          key={`${event.kind}-${event.id}`}
          label={humanizeTeamValue(event.kind)}
          value={event.date}
        />
      ))}

      <SectionHeader
        title="Staff Assessments"
        detail={`${profile.assessments.rows.length} current/history rows`}
      />
      {profile.assessments.rows.length === 0 ? (
        <StatusLine
          tone="neutral"
          label="No staff assessment is available yet."
        />
      ) : (
        profile.assessments.rows
          .slice(0, 8)
          .map((assessment) => (
            <EvidenceRow
              key={assessment.beliefId}
              label={`${assessment.authorName} · ${humanizeTeamValue(assessment.topicKey)}`}
              value={`${humanizeTeamValue(assessment.assessmentType)} · ${humanizeTeamValue(assessment.confidence)} confidence`}
              basis={`${assessment.formedAt} · ${assessment.evidenceSourceFamilyCount} evidence source famil${assessment.evidenceSourceFamilyCount === 1 ? 'y' : 'ies'}`}
            />
          ))
      )}
      {profile.assessments.disagreements.map((disagreement) => (
        <StatusLine
          key={disagreement.topicKey}
          tone="warning"
          label={`Staff disagree on ${humanizeTeamValue(disagreement.topicKey)}. ${disagreement.beliefIds.length} current views remain separate.`}
        />
      ))}

      <SectionHeader title="Authority Paths" />
      <Txt
        variant="footnote"
        tone="dim"
        style={{ marginBottom: tokens.space.xs }}
      >
        These are the actions your organization’s current rights permit. This
        profile does not bypass their proposal or approval workflow.
      </Txt>
      {profile.actions.length === 0 ? (
        <StatusLine
          tone="neutral"
          label="No player action is available from your current authority."
        />
      ) : (
        profile.actions.map((action) => (
          <View
            key={action.id}
            style={{
              paddingVertical: tokens.space.xs,
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
            }}
          >
            <EvidenceRow
              label={`${actionVerb(action)} ${humanizeTeamValue(action.category)}`}
              value={action.enabled ? 'Available' : 'Not available'}
              basis={
                action.disabledReason ??
                `Requires ${humanizeTeamValue(action.requiredRight)} authority`
              }
            />
          </View>
        ))
      )}
    </Screen>
  );
}
