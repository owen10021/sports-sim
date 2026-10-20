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
import {
  availabilityPresentation,
  humanizeTeamValue,
} from '../../../src/team/playerPresenter';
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

  const concerns = ordered.filter((profile) => {
    const availability = profile.snapshot.availability;
    return (
      !['full', 'no_known_concern'].includes(availability) ||
      (profile.health?.episodes.length ?? 0) > 0
    );
  });
  const out = concerns.filter(
    (profile) => profile.snapshot.availability === 'out',
  ).length;
  const limited = concerns.filter(
    (profile) => profile.snapshot.availability === 'limited',
  ).length;
  const underReview = concerns.filter(
    (profile) => profile.snapshot.availability === 'under_review',
  ).length;

  return (
    <Screen>
      <TeamShellHeader active="Health" detail={`${profiles.length} players`} />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">Medical</Txt>
        <Txt variant="caption" tone="dim">
          {out} out · {limited} limited · {underReview} under review
        </Txt>
      </View>

      {profiles.length === 0 ? (
        <StatusLine
          tone="neutral"
          label="No health information is available yet."
        />
      ) : concerns.length === 0 ? (
        <View style={{ paddingVertical: tokens.space.md }}>
          <StatusLine tone="good" label="No active medical concerns." />
        </View>
      ) : (
        concerns.map((profile) => {
          const availability = availabilityPresentation(
            profile.snapshot.availability,
          );
          const episode = profile.health?.episodes[0] ?? null;
          const recommendation = episode?.recommendations[0] ?? null;
          const clearance = episode?.clearance ?? null;
          const usage = profile.health?.recentUsage[0] ?? null;
          const name = footballDisplayName(profile.snapshot.name);
          const role = roleLabel(profile.snapshot.primaryRole);
          return (
            <Pressable
              key={profile.snapshot.playerId}
              accessibilityRole="button"
              accessibilityLabel={`${name}. ${role}. ${availability.label}.`}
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
                <Txt
                  variant="footnote"
                  tone={
                    availability.tone === 'neutral' ? 'dim' : availability.tone
                  }
                >
                  {availability.label}
                </Txt>
              </View>
              {episode?.conditionKey && (
                <Fact
                  label="Condition"
                  value={humanizeTeamValue(episode.conditionKey)}
                  basis={
                    episode.reports[0]
                      ? `${episode.reports[0].evaluatorName} · ${humanizeTeamValue(
                          episode.reports[0].confidence,
                        )} confidence`
                      : undefined
                  }
                />
              )}
              {recommendation !== null && (
                <Fact
                  label="Recommendation"
                  value={humanizeTeamValue(recommendation.participation)}
                  basis={`${recommendation.medicalName} · ${recommendation.issuedAt}`}
                />
              )}
              {clearance !== null && (
                <Fact
                  label="Clearance"
                  value={humanizeTeamValue(clearance.participation)}
                  basis={`Committed ${clearance.committedAt}`}
                />
              )}
              {usage !== null && (
                <Fact
                  label="Recent usage"
                  value={`${usage.plays} plays · ${usage.workloadUnits} workload units`}
                  basis={usage.playedAt}
                />
              )}
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}
