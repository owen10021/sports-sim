import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { medicalAccessibilityLabel } from '../../../src/accessibility/semanticLabels';
import { EvidenceRow } from '../../../src/design/components/EvidenceRow';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { useProduct } from '../../../src/product/ProductProvider';
import {
  availabilityPresentation,
  humanizeTeamValue,
} from '../../../src/team/playerPresenter';
import { TeamAreaNav } from '../../../src/team/TeamAreaNav';

const openPlayer = (playerId: string) =>
  router.push(`/(tabs)/team/player/${playerId}` as Href);

export default function HealthRoute() {
  const product = useProduct();
  const profiles = product.teamProfiles('roster');
  const ordered = [...profiles].sort((a, b) => {
    const rank = (availability: string) =>
      [
        'out',
        'under_review',
        'limited',
        'not_known',
        'no_known_concern',
        'full',
      ].indexOf(availability);
    return (
      rank(a.snapshot.availability) - rank(b.snapshot.availability) ||
      a.snapshot.name.localeCompare(b.snapshot.name)
    );
  });

  return (
    <Screen
      title="Health"
      subtitle="Clearance, recommendation and usage stay distinct"
    >
      <TeamAreaNav active="Health" />
      <StatusLine
        tone="info"
        label="Medical recommendation is advice. Clearance is the recorded decision boundary. Usage is what actually happened."
      />
      <SectionHeader
        title="Roster health"
        detail={`${ordered.length} players`}
      />
      {ordered.length === 0 ? (
        <StatusLine
          tone="neutral"
          label="No health information is available yet."
        />
      ) : (
        ordered.map((profile) => {
          const availability = availabilityPresentation(
            profile.snapshot.availability,
          );
          const episode = profile.health?.episodes[0] ?? null;
          const recommendation = episode?.recommendations[0] ?? null;
          const clearance = episode?.clearance ?? null;
          const usage = profile.health?.recentUsage[0] ?? null;
          const observationLabel = episode?.conditionKey
            ? humanizeTeamValue(episode.conditionKey)
            : 'No named concern';
          const recommendationLabel =
            recommendation === null
              ? 'No current recommendation'
              : humanizeTeamValue(recommendation.participation);
          const clearanceLabel =
            clearance === null
              ? 'No recorded clearance'
              : humanizeTeamValue(clearance.participation);
          const usageLabel =
            usage === null
              ? 'No resolved-game usage'
              : `${usage.plays} plays, ${usage.workloadUnits} workload units`;
          return (
            <Pressable
              key={profile.snapshot.playerId}
              accessibilityRole="button"
              accessibilityLabel={medicalAccessibilityLabel({
                name: profile.snapshot.name,
                role: profile.snapshot.primaryRole,
                availability: availability.label,
                observation: observationLabel,
                recommendation: recommendationLabel,
                clearance: clearanceLabel,
                usage: usageLabel,
              })}
              accessibilityHint="Opens the canonical player profile"
              onPress={() => openPlayer(profile.snapshot.playerId)}
              style={({ pressed }) => ({
                opacity: pressed ? 0.68 : 1,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                paddingVertical: tokens.space.sm,
                gap: tokens.space.xs,
              })}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  gap: tokens.space.sm,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{profile.snapshot.name}</Txt>
                  <Txt variant="footnote" tone="dim">
                    {profile.snapshot.primaryRole} · age{' '}
                    {profile.snapshot.ageYears}
                  </Txt>
                </View>
                <StatusLine
                  tone={availability.tone}
                  label={availability.label}
                />
              </View>
              <EvidenceRow
                label="Medical observation"
                value={
                  episode?.conditionKey
                    ? humanizeTeamValue(episode.conditionKey)
                    : 'No named concern'
                }
                basis={
                  episode?.reports[0]
                    ? `${episode.reports[0].evaluatorName} · ${humanizeTeamValue(episode.reports[0].confidence)} confidence`
                    : undefined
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
                label="Recent actual usage"
                value={
                  usage === null
                    ? 'No resolved-game usage'
                    : `${usage.plays} plays · ${usage.workloadUnits} workload units`
                }
                basis={usage?.playedAt}
              />
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}
