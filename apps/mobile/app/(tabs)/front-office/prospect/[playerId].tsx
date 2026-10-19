import type {
  PackageFAssessmentContent,
  PackageFProfileEntry,
} from '@sport-sim/sim-core';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';
import { EvidenceRow } from '../../../../src/design/components/EvidenceRow';
import { Screen } from '../../../../src/design/components/Screen';
import { SectionHeader } from '../../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../../src/design/components/StatusLine';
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
      <Screen title="Prospect" subtitle="Profile unavailable">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ Back</Txt>
        </Pressable>
        <StatusLine
          tone="warning"
          label="This player is not available in the current organization knowledge view."
        />
      </Screen>
    );
  }

  const { snapshot } = profile;
  const latestObservation = profile.development.observations[0] ?? null;

  return (
    <Screen
      title={snapshot.name}
      subtitle={`${snapshot.primaryRole} · age ${snapshot.ageYears} · ${entry === 'history' ? 'career history' : 'draft prospect'}`}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ Back</Txt>
      </Pressable>

      {boardProspect !== undefined && entry === 'draft' && (
        <>
          <SectionHeader title="Board context" />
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
            basis="Roster need is decision context; it does not rewrite the scouting tier."
          />
          <EvidenceRow
            label="Selection context"
            value={humanizeTeamValue(boardProspect.selectionRecommendation)}
          />
        </>
      )}

      <SectionHeader title="What we know" />
      <EvidenceRow label="Listed role" value={snapshot.primaryRole} />
      <EvidenceRow
        label="Availability"
        value={humanizeTeamValue(snapshot.availability)}
      />
      <EvidenceRow
        label="Latest observed development evidence"
        value={
          latestObservation === null
            ? 'Unknown — no legitimate observation yet'
            : `${humanizeTeamValue(latestObservation.dimension)}: ${humanizeTeamValue(latestObservation.signal)}`
        }
        basis={
          latestObservation === null
            ? undefined
            : `${latestObservation.sourceName} · ${latestObservation.observedAt} · ${humanizeTeamValue(latestObservation.confidence)} confidence`
        }
      />

      <SectionHeader
        title="Staff assessments"
        detail={`${profile.assessments.rows.length} recorded view${profile.assessments.rows.length === 1 ? '' : 's'}`}
      />
      {profile.assessments.rows.length === 0 ? (
        <StatusLine
          tone="neutral"
          label="No staff assessment is legitimately available yet. Unknown stays unknown."
        />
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
          <SectionHeader title="Staff disagreement" />
          {profile.assessments.disagreements.map((disagreement) => (
            <StatusLine
              key={disagreement.topicKey}
              tone="warning"
              label={`Staff disagree on ${humanizeTeamValue(disagreement.topicKey)}.`}
            />
          ))}
        </>
      )}

      <SectionHeader title="Medical" />
      {profile.health === null ? (
        <StatusLine
          tone="neutral"
          label="No organization medical information is available. The app will not invent certainty."
        />
      ) : profile.health.episodes.length === 0 ? (
        <Txt tone="dim">
          No recorded medical episode is visible to this organization.
        </Txt>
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

      <SectionHeader title="Career context" />
      <EvidenceRow
        label="Recorded timeline"
        value={`${profile.history.events.length} event${profile.history.events.length === 1 ? '' : 's'}`}
      />
      <StatusLine
        tone="neutral"
        label="Drafting this player does not unlock a hidden true rating. Camp, practice and games create future evidence."
      />
    </Screen>
  );
}
