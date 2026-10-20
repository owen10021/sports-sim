import type {
  PackageFAssessmentContent,
  PackageFProfileEntry,
} from '@sport-sim/sim-core';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';
import { EvidenceRow } from '../../../../src/design/components/EvidenceRow';
import { Screen } from '../../../../src/design/components/Screen';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { WorkspaceHeader } from '../../../../src/design/components/WorkspaceHeader';
import { WorkspacePanel } from '../../../../src/design/components/WorkspacePanel';
import { Txt } from '../../../../src/design/components/Txt';
import { tokens } from '../../../../src/design/tokens';
import { useProduct } from '../../../../src/product/ProductProvider';
import { humanizeTeamValue } from '../../../../src/team/playerPresenter';

const assessmentSummary = (content: PackageFAssessmentContent): string => {
  switch (content.kind) {
    case 'scouting':
      return content.reading === null
        ? `Question: ${humanizeTeamValue(content.questionKey)}`
        : `${humanizeTeamValue(content.reading)} · ${humanizeTeamValue(content.questionKey)}`;
    case 'medical':
      return `${content.structuralFinding} · ${content.riskFinding}`;
    case 'acquisition_tier':
      return `Tier ${content.tier}`;
    case 'other':
      return 'Assessment recorded';
  }
};

export default function ProspectRoute() {
  const params = useLocalSearchParams<{
    playerId?: string | string[];
    entry?: string | string[];
  }>();
  const product = useProduct();
  const playerId = Array.isArray(params.playerId)
    ? params.playerId[0]
    : params.playerId;
  const rawEntry = Array.isArray(params.entry) ? params.entry[0] : params.entry;
  const entry: PackageFProfileEntry =
    rawEntry === 'history' ? 'history' : 'draft';
  const profile = playerId ? product.playerProfile(playerId, entry) : null;
  const boardProspect = product
    .warRoom()
    ?.boardTiers.flatMap((tier) => tier.prospects)
    .find((prospect) => prospect.playerId === playerId);

  if (profile === null) {
    return (
      <Screen title="Prospect">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ Back</Txt>
        </Pressable>
        <StatusLine
          tone="warning"
          label="This player isn't in your current scouting file."
        />
      </Screen>
    );
  }

  const { snapshot } = profile;
  const latestObservation = profile.development.observations[0] ?? null;

  return (
    <Screen>
      <WorkspaceHeader
        area={entry === 'history' ? 'Draft Archive' : 'Draft Room'}
        title={snapshot.name}
        detail={`${humanizeTeamValue(snapshot.primaryRole)} · Age ${snapshot.ageYears}`}
        facts={[
          {
            label: 'Board tier',
            value:
              boardProspect === undefined || entry !== 'draft'
                ? '—'
                : String(boardProspect.boardTier),
          },
          {
            label: 'Reports',
            value: String(profile.assessments.rows.length),
          },
          {
            label: 'Medical',
            value:
              profile.health === null
                ? '—'
                : String(profile.health.episodes.length),
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ Back</Txt>
      </Pressable>

      {boardProspect !== undefined && entry === 'draft' && (
        <>
          <WorkspacePanel title="Board context" />
          <EvidenceRow
            label="Board tier"
            value={`Tier ${boardProspect.boardTier}`}
          />
          <EvidenceRow
            label="Projected role"
            value={boardProspect.roleProjection ?? 'Unresolved'}
          />
          <EvidenceRow
            label="Roster priority"
            value={humanizeTeamValue(boardProspect.needPriority)}
          />
          <EvidenceRow
            label="Selection context"
            value={humanizeTeamValue(boardProspect.selectionRecommendation)}
          />
        </>
      )}

      <WorkspacePanel title="What we know" />
      <EvidenceRow label="Listed role" value={snapshot.primaryRole} />
      <EvidenceRow
        label="Availability"
        value={humanizeTeamValue(snapshot.availability)}
      />
      <EvidenceRow
        label="Latest observed development evidence"
        value={
          latestObservation === null
            ? 'No observation yet'
            : `${humanizeTeamValue(latestObservation.dimension)}: ${humanizeTeamValue(latestObservation.signal)}`
        }
        basis={
          latestObservation === null
            ? undefined
            : `${latestObservation.sourceName} · ${latestObservation.observedAt} · ${humanizeTeamValue(latestObservation.confidence)} confidence`
        }
      />

      <WorkspacePanel
        title="Staff reports"
        detail={`${profile.assessments.rows.length} report${profile.assessments.rows.length === 1 ? '' : 's'}`}
      />
      {profile.assessments.rows.length === 0 ? (
        <StatusLine tone="neutral" label="No staff report yet." />
      ) : (
        profile.assessments.rows
          .slice(0, 12)
          .map((assessment) => (
            <EvidenceRow
              key={assessment.beliefId}
              label={`${assessment.authorName} · ${humanizeTeamValue(assessment.assessmentType)}`}
              value={assessmentSummary(assessment.content)}
              basis={`${humanizeTeamValue(assessment.confidence)} confidence · ${assessment.formedAt} · ${assessment.evidenceSourceFamilyCount} source ${assessment.evidenceSourceFamilyCount === 1 ? 'family' : 'families'}`}
            />
          ))
      )}

      {profile.assessments.disagreements.length > 0 && (
        <>
          <WorkspacePanel title="Staff disagreement" />
          {profile.assessments.disagreements.map((disagreement) => (
            <StatusLine
              key={disagreement.topicKey}
              tone="warning"
              label={`Staff disagree on ${humanizeTeamValue(disagreement.topicKey)}.`}
            />
          ))}
        </>
      )}

      <WorkspacePanel title="Medical" />
      {profile.health === null ? (
        <StatusLine tone="neutral" label="No medical report yet." />
      ) : profile.health.episodes.length === 0 ? (
        <Txt tone="dim">No injuries on file.</Txt>
      ) : (
        profile.health.episodes
          .slice(0, 5)
          .map((episode) => (
            <EvidenceRow
              key={episode.episodeId}
              label={humanizeTeamValue(episode.conditionKey)}
              value={`${episode.reports.length} report${episode.reports.length === 1 ? '' : 's'} visible`}
            />
          ))
      )}

      <WorkspacePanel title="Timeline" />
      <EvidenceRow
        label="Career events"
        value={`${profile.history.events.length} event${profile.history.events.length === 1 ? '' : 's'}`}
      />
    </Screen>
  );
}
