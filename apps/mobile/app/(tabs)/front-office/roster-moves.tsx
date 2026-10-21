import type { RosterStatusAction } from '@sport-sim/sim-core';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { WorkspaceHeader } from '../../../src/design/components/WorkspaceHeader';
import { WorkspacePanel } from '../../../src/design/components/WorkspacePanel';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { FrontOfficeAreaNav } from '../../../src/frontOffice/FrontOfficeAreaNav';
import { humanize, money } from '../../../src/frontOffice/frontOfficePresenter';
import {
  DEFAULT_FRONT_OFFICE_WORKSPACE_STATE,
  frontOfficeNavigationMemory,
  restoreFrontOfficeWorkspace,
  saveFrontOfficeWorkspace,
  type FrontOfficeWorkspaceState,
} from '../../../src/frontOffice/workspaceState';
import { useProduct } from '../../../src/product/ProductProvider';

const movesFor = (
  status: 'active' | 'reserve' | 'practice_squad',
): readonly {
  readonly action: RosterStatusAction;
  readonly label: string;
}[] => {
  switch (status) {
    case 'active':
      return [{ action: 'active_to_reserve', label: 'Move to reserve' }];
    case 'reserve':
      return [{ action: 'reserve_to_active', label: 'Activate' }];
    case 'practice_squad':
      return [
        { action: 'practice_squad_to_active', label: 'Promote to active' },
        { action: 'practice_squad_to_reserve', label: 'Move to reserve' },
      ];
  }
};

export default function RosterMovesRoute() {
  const product = useProduct();
  const roster = product.roster;
  const organizationId =
    product.preferences?.organizationId ?? roster?.meta.organizationId ?? null;
  const hydrated = useRef<string | null>(null);
  const [workspace, setWorkspace] = useState<FrontOfficeWorkspaceState>({
    ...DEFAULT_FRONT_OFFICE_WORKSPACE_STATE,
    activeSubTab: 'roster-moves',
  });

  useEffect(() => {
    if (organizationId === null || hydrated.current === organizationId) return;
    const restored = restoreFrontOfficeWorkspace(
      frontOfficeNavigationMemory,
      organizationId,
    );
    setWorkspace({
      ...(restored?.state ?? DEFAULT_FRONT_OFFICE_WORKSPACE_STATE),
      activeSubTab: 'roster-moves',
    });
    hydrated.current = organizationId;
  }, [organizationId]);

  useEffect(() => {
    if (organizationId !== null)
      saveFrontOfficeWorkspace(
        frontOfficeNavigationMemory,
        organizationId,
        workspace,
        0,
      );
  }, [organizationId, workspace]);

  const selected =
    roster?.rows.find((row) => row.playerId === workspace.anchorId) ?? null;
  const contract =
    selected === null ? null : product.contractWorkspace(selected.playerId);
  const releaseSummary = (() => {
    if (
      contract?.releaseConsequencesUnavailableReason !== null &&
      contract?.releaseConsequencesUnavailableReason !== undefined
    )
      return "Release impact isn't available for this contract yet. The move stays blocked rather than guessing at the cap hit.";
    if (
      contract?.releaseConsequences === null ||
      contract?.releaseConsequences === undefined
    )
      return 'No active contract release impact is available.';
    const dead = contract.releaseConsequences.deadCapBySeason
      .map((item) => `${item.season}: ${money(item.amount)} dead cap`)
      .join('\n');
    return `${dead || 'No dead cap recorded.'}\nGuaranteed cash due: ${money(contract.releaseConsequences.guaranteedCashDue)}`;
  })();

  const confirmStatusMove = (action: RosterStatusAction, label: string) => {
    if (selected === null) return;
    Alert.alert(
      `${label} ${selected.name}?`,
      `Current list: ${humanize(selected.rosterStatus)}. The kernel will re-check roster room, contract rights, authority and stale state before committing.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: label,
          onPress: () =>
            void product.changeRosterStatus(selected.playerId, action),
        },
      ],
    );
  };

  const confirmRelease = () => {
    if (selected === null) return;
    Alert.alert(
      `Release ${selected.name}?`,
      `${releaseSummary}\n\nActive/reserve releases may enter waivers under the current ruleset. This cannot silently skip the proposal and authority checks.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Release',
          style: 'destructive',
          onPress: () => void product.releasePlayer(selected.playerId),
        },
      ],
    );
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: tokens.color.base }}
      edges={['top']}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          paddingBottom: tokens.space.xxl,
        }}
      >
        <WorkspaceHeader
          area="Front Office"
          title="Roster Moves"
          detail={roster?.meta.asOf ?? 'Roster loading'}
          facts={[
            { label: 'Players', value: String(roster?.rows.length ?? 0) },
            {
              label: 'Active',
              value: String(
                roster?.rows.filter((row) => row.rosterStatus === 'active')
                  .length ?? 0,
              ),
            },
            {
              label: 'Reserve',
              value: String(
                roster?.rows.filter((row) => row.rosterStatus === 'reserve')
                  .length ?? 0,
              ),
            },
            {
              label: 'Practice',
              value: String(
                roster?.rows.filter(
                  (row) => row.rosterStatus === 'practice_squad',
                ).length ?? 0,
              ),
            },
          ]}
        />
        <FrontOfficeAreaNav active="Roster Moves" />
        {product.error !== null && (
          <StatusLine tone="warning" label={product.error.message} />
        )}

        {roster === null ? (
          <StatusLine
            tone="neutral"
            label="Roster moves unavailable until career setup is ready."
          />
        ) : (
          <>
            <WorkspacePanel
              title="Roster"
              detail={`${roster.rows.length} players`}
            />
            {roster.rows.map((row) => (
              <Pressable
                key={row.playerId}
                accessibilityRole="button"
                accessibilityState={{
                  selected: workspace.anchorId === row.playerId,
                }}
                onPress={() =>
                  setWorkspace((current) => ({
                    ...current,
                    anchorId: row.playerId,
                  }))
                }
                style={({ pressed }) => ({
                  minHeight: tokens.touch.min,
                  justifyContent: 'center',
                  borderBottomWidth: tokens.hairlineWidth,
                  borderBottomColor: tokens.color.hairline,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Txt style={{ fontWeight: '700' }}>
                  {workspace.anchorId === row.playerId ? '> ' : ''}
                  {row.name} | {row.primaryRole}
                </Txt>
                <Txt tone="dim">
                  {humanize(row.rosterStatus)} | {humanize(row.availability)}
                </Txt>
              </Pressable>
            ))}
          </>
        )}

        {selected !== null && (
          <>
            <WorkspacePanel
              title={selected.name}
              detail={humanize(selected.rosterStatus)}
            />
            <Txt>{releaseSummary}</Txt>

            <WorkspacePanel title="List Moves" />
            {movesFor(selected.rosterStatus).map((move) => (
              <Pressable
                key={move.action}
                accessibilityRole="button"
                disabled={product.busy}
                onPress={() => confirmStatusMove(move.action, move.label)}
                style={({ pressed }) => ({
                  minHeight: tokens.touch.min,
                  justifyContent: 'center',
                  borderBottomWidth: tokens.hairlineWidth,
                  borderBottomColor: tokens.color.hairline,
                  opacity: product.busy ? 0.45 : pressed ? 0.7 : 1,
                })}
              >
                <Txt tone="accent">{move.label}</Txt>
              </Pressable>
            ))}

            <WorkspacePanel title="Release / Waive" />
            <StatusLine
              tone="warning"
              label="High-consequence move. The confirmation repeats the known contract consequences before submission."
            />
            <Pressable
              accessibilityRole="button"
              disabled={product.busy || contract?.releaseConsequences === null}
              onPress={confirmRelease}
              style={({ pressed }) => ({
                minHeight: tokens.touch.min,
                justifyContent: 'center',
                opacity:
                  product.busy || contract?.releaseConsequences === null
                    ? 0.45
                    : pressed
                      ? 0.7
                      : 1,
              })}
            >
              <Txt tone="danger">Release player</Txt>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
