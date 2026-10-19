import type { PackageFPlayerProfile } from '@sport-sim/sim-core';
import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { EvidenceRow } from '../../../src/design/components/EvidenceRow';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { useProduct } from '../../../src/product/ProductProvider';
import {
  actionVerb,
  humanizeTeamValue,
} from '../../../src/team/playerPresenter';
import { TeamAreaNav } from '../../../src/team/TeamAreaNav';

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

  return (
    <Screen
      title="Depth & Roles"
      subtitle="Deployment, responsibility and real authority"
    >
      <TeamAreaNav active="Depth & Roles" />
      <StatusLine
        tone="info"
        label="Depth is presented from recorded designations. Changes still follow the organization’s real authority path."
      />
      <SectionHeader
        title="Current roles"
        detail={`${ordered.length} players`}
      />
      {ordered.length === 0 ? (
        <StatusLine tone="neutral" label="No roster roles are available yet." />
      ) : (
        ordered.map((profile) => {
          const designation = latestDesignation(profile);
          const roleActions = profile.actions.filter(
            (action) =>
              action.category === 'workload_usage' ||
              action.category === 'roster',
          );
          return (
            <Pressable
              key={profile.snapshot.playerId}
              accessibilityRole="button"
              accessibilityLabel={`${profile.snapshot.name}. ${profile.snapshot.primaryRole}. ${designation === null ? 'No current game-day designation recorded' : `Depth ${designation.depthOrder ?? 'not set'}, ${designation.roleKey ?? 'role not named'}`}.`}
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
                <Txt variant="footnote" tone="dim">
                  {designation?.status === 'active'
                    ? 'Active'
                    : designation?.status === 'inactive'
                      ? 'Inactive'
                      : 'Undesignated'}
                </Txt>
              </View>
              <EvidenceRow
                label="Recorded role"
                value={
                  designation === null
                    ? 'No current designation'
                    : [
                        designation.unitKey,
                        designation.roleKey,
                        designation.depthOrder === null
                          ? null
                          : `depth ${designation.depthOrder}`,
                      ]
                        .filter(Boolean)
                        .map((value) => humanizeTeamValue(value))
                        .join(' · ') || 'Designation recorded'
                }
              />
              {roleActions.length > 0 && (
                <Txt variant="caption" tone="dim">
                  Authority path:{' '}
                  {roleActions
                    .map(
                      (action) =>
                        `${actionVerb(action)} ${humanizeTeamValue(action.category)}`,
                    )
                    .join(' · ')}
                </Txt>
              )}
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}
