import type { PackageFPlayerProfile } from '@sport-sim/sim-core';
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

const latestDesignation = (profile: PackageFPlayerProfile) =>
  [...profile.football.designations].sort((a, b) =>
    b.committedAt.localeCompare(a.committedAt),
  )[0] ?? null;

const openPlayer = (playerId: string) =>
  router.push(`/(tabs)/team/player/${playerId}` as Href);

export default function DepthRolesRoute() {
  const product = useProduct();
  const profiles = product.teamProfiles('roster');
  const ordered = [...profiles].sort((a, b) => {
    const left = latestDesignation(a);
    const right = latestDesignation(b);
    if (left !== null && right === null) return -1;
    if (left === null && right !== null) return 1;
    if (left?.depthOrder !== right?.depthOrder)
      return (left?.depthOrder ?? 999) - (right?.depthOrder ?? 999);
    return (
      a.snapshot.primaryRole.localeCompare(b.snapshot.primaryRole) ||
      a.snapshot.name.localeCompare(b.snapshot.name)
    );
  });
  const designatedProfiles = ordered.filter(
    (profile) => latestDesignation(profile) !== null,
  );

  return (
    <Screen>
      <TeamShellHeader
        active="Depth & Roles"
        detail={`${profiles.length} players`}
      />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
        }}
      >
        <Txt variant="title">Depth chart</Txt>
        <Txt variant="caption" tone="dim">
          {designatedProfiles.length} assigned
        </Txt>
      </View>

      {profiles.length === 0 ? (
        <StatusLine tone="neutral" label="No roster players available." />
      ) : designatedProfiles.length === 0 ? (
        <View
          style={{ paddingVertical: tokens.space.md, gap: tokens.space.xxs }}
        >
          <StatusLine tone="neutral" label="Depth chart not set yet." />
          <Txt variant="footnote" tone="dim">
            Game-day roles will appear here once they are recorded.
          </Txt>
        </View>
      ) : (
        designatedProfiles.map((profile) => {
          const designation = latestDesignation(profile)!;
          const name = footballDisplayName(profile.snapshot.name);
          const role = roleLabel(profile.snapshot.primaryRole);
          const assignment = [
            designation.unitKey,
            designation.roleKey,
            designation.depthOrder === null
              ? null
              : `#${designation.depthOrder}`,
          ]
            .filter((value): value is string => value !== null)
            .map((value) => humanizeTeamValue(value))
            .join(' · ');
          return (
            <Pressable
              key={profile.snapshot.playerId}
              accessibilityRole="button"
              accessibilityLabel={`${name}. ${role}. ${assignment}.`}
              accessibilityHint="Opens the player profile"
              onPress={() => openPlayer(profile.snapshot.playerId)}
              style={({ pressed }) => ({
                opacity: pressed ? 0.68 : 1,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                paddingVertical: tokens.space.sm,
                gap: 3,
              })}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'baseline',
                  gap: tokens.space.sm,
                }}
              >
                <Txt variant="bodyStrong" style={{ flex: 1 }}>
                  {name}
                </Txt>
                {designation.depthOrder !== null && (
                  <Txt variant="bodyStrong" tone="accent">
                    #{designation.depthOrder}
                  </Txt>
                )}
              </View>
              <Txt variant="footnote" tone="dim">
                {role} · age {profile.snapshot.ageYears}
              </Txt>
              <Txt variant="footnote">{assignment}</Txt>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}
