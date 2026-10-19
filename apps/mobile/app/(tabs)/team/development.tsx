import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { EvidenceRow } from '../../../src/design/components/EvidenceRow';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { useProduct } from '../../../src/product/ProductProvider';
import { humanizeTeamValue } from '../../../src/team/playerPresenter';
import { TeamAreaNav } from '../../../src/team/TeamAreaNav';

const openPlayer = (playerId: string) =>
  router.push(`/(tabs)/team/player/${playerId}` as Href);

export default function DevelopmentRoute() {
  const product = useProduct();
  const profiles = product.teamProfiles('roster');
  const ordered = [...profiles].sort((a, b) => {
    const evidenceA =
      a.development.observations.length + a.development.allocations.length;
    const evidenceB =
      b.development.observations.length + b.development.allocations.length;
    return (
      evidenceB - evidenceA || a.snapshot.name.localeCompare(b.snapshot.name)
    );
  });

  return (
    <Screen
      title="Development"
      subtitle="Opportunity, teaching and observed change — never XP"
    >
      <TeamAreaNav active="Development" />
      <StatusLine
        tone="info"
        label="Development shows legitimate observations and opportunity history. It does not expose hidden capability or potential."
      />
      <SectionHeader
        title="Development evidence"
        detail={`${ordered.length} players`}
      />
      {ordered.length === 0 ? (
        <StatusLine
          tone="neutral"
          label="No development information is available yet."
        />
      ) : (
        ordered.map((profile) => {
          const observation = profile.development.observations[0] ?? null;
          const allocation = profile.development.allocations[0] ?? null;
          const scheme = profile.development.schemeAssignments[0] ?? null;
          const objective = profile.development.planObjectives[0] ?? null;
          return (
            <Pressable
              key={profile.snapshot.playerId}
              accessibilityRole="button"
              accessibilityLabel={`${profile.snapshot.name}. ${profile.snapshot.primaryRole}. ${profile.development.observations.length} observations. ${profile.development.allocations.length} opportunity allocations.`}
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
                <Txt variant="caption" tone="dim">
                  {profile.development.observations.length} obs ·{' '}
                  {profile.development.allocations.length} opp
                </Txt>
              </View>
              <EvidenceRow
                label="Latest observation"
                value={
                  observation === null
                    ? 'No observed development evidence yet'
                    : `${humanizeTeamValue(observation.dimension)}: ${humanizeTeamValue(observation.signal)}`
                }
                basis={
                  observation === null
                    ? undefined
                    : `${observation.sourceName} · ${observation.observedAt} · ${humanizeTeamValue(observation.confidence)} confidence`
                }
              />
              <EvidenceRow
                label="Recent opportunity"
                value={
                  allocation === null
                    ? 'No recorded allocation'
                    : `${allocation.units} units · ${humanizeTeamValue(allocation.scopeKey)}`
                }
                basis={
                  allocation?.teacherName
                    ? `Teacher: ${allocation.teacherName}`
                    : undefined
                }
              />
              <EvidenceRow
                label="Scheme responsibility"
                value={
                  scheme === null
                    ? 'No recorded assignment'
                    : `${humanizeTeamValue(scheme.schemeKey)} · ${scheme.responsibilityKeys.length} responsibilities`
                }
              />
              <EvidenceRow
                label="Plan objective"
                value={
                  objective === null
                    ? 'No current objective'
                    : `${humanizeTeamValue(objective.objectiveKey)} · ${humanizeTeamValue(objective.priority)}`
                }
              />
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}
