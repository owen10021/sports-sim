import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import {
  footballDisplayName,
  roleLabel,
} from '../../../src/design/footballLanguage';
import { tokens } from '../../../src/design/tokens';
import { useProduct } from '../../../src/product/ProductProvider';
import { humanizeTeamValue } from '../../../src/team/playerPresenter';
import { TeamShellHeader } from '../../../src/team/TeamShellHeader';

const openPlayer = (playerId: string) =>
  router.push(`/(tabs)/team/player/${playerId}` as Href);

function Fact({
  label,
  value,
  basis,
}: {
  readonly label: string;
  readonly value: string;
  readonly basis?: string;
}) {
  return (
    <View style={{ gap: 2, paddingTop: tokens.space.xs }}>
      <Txt variant="caption" tone="dim">
        {label}
      </Txt>
      <Txt variant="bodyStrong">{value}</Txt>
      {basis !== undefined && (
        <Txt variant="caption" tone="dim">
          {basis}
        </Txt>
      )}
    </View>
  );
}

export default function DevelopmentRoute() {
  const product = useProduct();
  const profiles = product.teamProfiles('roster');
  const ordered = [...profiles].sort((a, b) => {
    const evidenceA =
      a.development.observations.length +
      a.development.allocations.length +
      a.development.schemeAssignments.length +
      a.development.planObjectives.length;
    const evidenceB =
      b.development.observations.length +
      b.development.allocations.length +
      b.development.schemeAssignments.length +
      b.development.planObjectives.length;
    return (
      evidenceB - evidenceA || a.snapshot.name.localeCompare(b.snapshot.name)
    );
  });

  const developmentUpdates = ordered.filter(
    (profile) =>
      profile.development.observations.length > 0 ||
      profile.development.allocations.length > 0 ||
      profile.development.schemeAssignments.length > 0 ||
      profile.development.planObjectives.length > 0,
  );
  const observations = developmentUpdates.reduce(
    (sum, profile) => sum + profile.development.observations.length,
    0,
  );
  const opportunities = developmentUpdates.reduce(
    (sum, profile) => sum + profile.development.allocations.length,
    0,
  );

  return (
    <Screen>
      <TeamShellHeader
        active="Development"
        detail={`${profiles.length} players`}
      />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">Development</Txt>
        <Txt variant="caption" tone="dim">
          {developmentUpdates.length} players with updates · {observations}{' '}
          observations · {opportunities} opportunities
        </Txt>
      </View>

      {profiles.length === 0 ? (
        <StatusLine
          tone="neutral"
          label="No development information is available yet."
        />
      ) : developmentUpdates.length === 0 ? (
        <View style={{ paddingVertical: tokens.space.md }}>
          <StatusLine tone="neutral" label="No development updates yet." />
        </View>
      ) : (
        developmentUpdates.map((profile) => {
          const observation = profile.development.observations[0] ?? null;
          const allocation = profile.development.allocations[0] ?? null;
          const scheme = profile.development.schemeAssignments[0] ?? null;
          const objective = profile.development.planObjectives[0] ?? null;
          const name = footballDisplayName(profile.snapshot.name);
          const role = roleLabel(profile.snapshot.primaryRole);
          return (
            <Pressable
              key={profile.snapshot.playerId}
              accessibilityRole="button"
              accessibilityLabel={`${name}. ${role}. ${profile.development.observations.length} observations. ${profile.development.allocations.length} opportunities.`}
              accessibilityHint="Opens the player profile"
              onPress={() => openPlayer(profile.snapshot.playerId)}
              style={({ pressed }) => ({
                opacity: pressed ? 0.68 : 1,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                paddingVertical: tokens.space.sm,
              })}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'baseline',
                  gap: tokens.space.sm,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{name}</Txt>
                  <Txt variant="footnote" tone="dim">
                    {role} · age {profile.snapshot.ageYears}
                  </Txt>
                </View>
                <Txt variant="caption" tone="dim">
                  {profile.development.observations.length} obs ·{' '}
                  {profile.development.allocations.length} opp
                </Txt>
              </View>

              {observation !== null && (
                <Fact
                  label="Observation"
                  value={`${humanizeTeamValue(observation.dimension)} · ${humanizeTeamValue(
                    observation.signal,
                  )}`}
                  basis={`${observation.sourceName} · ${observation.observedAt} · ${humanizeTeamValue(
                    observation.confidence,
                  )} confidence`}
                />
              )}
              {allocation !== null && (
                <Fact
                  label="Opportunity"
                  value={`${allocation.units} units · ${humanizeTeamValue(
                    allocation.scopeKey,
                  )}`}
                  basis={
                    allocation.teacherName
                      ? `Teacher: ${allocation.teacherName}`
                      : undefined
                  }
                />
              )}
              {scheme !== null && (
                <Fact
                  label="Scheme"
                  value={`${humanizeTeamValue(scheme.schemeKey)} · ${
                    scheme.responsibilityKeys.length
                  } responsibilities`}
                />
              )}
              {objective !== null && (
                <Fact
                  label="Objective"
                  value={`${humanizeTeamValue(
                    objective.objectiveKey,
                  )} · ${humanizeTeamValue(objective.priority)}`}
                />
              )}
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}
