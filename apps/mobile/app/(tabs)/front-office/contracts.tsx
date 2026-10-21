import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { WorkspaceHeader } from '../../../src/design/components/WorkspaceHeader';
import { WorkspacePanel } from '../../../src/design/components/WorkspacePanel';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { ContractOfferEditor } from '../../../src/frontOffice/ContractOfferEditor';
import { FrontOfficeAreaNav } from '../../../src/frontOffice/FrontOfficeAreaNav';
import {
  actionDisabledText,
  contractOfferSummary,
  humanize,
  money,
} from '../../../src/frontOffice/frontOfficePresenter';
import {
  DEFAULT_FRONT_OFFICE_WORKSPACE_STATE,
  frontOfficeNavigationMemory,
  restoreFrontOfficeWorkspace,
  saveFrontOfficeWorkspace,
  type FrontOfficeWorkspaceState,
} from '../../../src/frontOffice/workspaceState';
import { useProduct } from '../../../src/product/ProductProvider';

export default function ContractsRoute() {
  const product = useProduct();
  const roster = product.roster;
  const organizationId =
    product.preferences?.organizationId ?? roster?.meta.organizationId ?? null;
  const hydrated = useRef<string | null>(null);
  const [workspace, setWorkspace] = useState<FrontOfficeWorkspaceState>({
    ...DEFAULT_FRONT_OFFICE_WORKSPACE_STATE,
    activeSubTab: 'contracts',
  });

  useEffect(() => {
    if (organizationId === null || hydrated.current === organizationId) return;
    const restored = restoreFrontOfficeWorkspace(
      frontOfficeNavigationMemory,
      organizationId,
    );
    setWorkspace({
      ...(restored?.state ?? DEFAULT_FRONT_OFFICE_WORKSPACE_STATE),
      activeSubTab: 'contracts',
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

  const rows = useMemo(
    () =>
      roster === null
        ? []
        : roster.rows
            .filter((row) => row.contract !== null)
            .slice()
            .sort(
              (a, b) =>
                (a.contract?.finalSeason ?? 9999) -
                  (b.contract?.finalSeason ?? 9999) ||
                a.name.localeCompare(b.name),
            ),
    [roster],
  );
  const selected = new Set(workspace.selectedContractPlayerIds);
  const detail =
    workspace.anchorId === null
      ? null
      : product.contractWorkspace(workspace.anchorId);
  const canOffer =
    detail?.allowedActions.find((action) => action.id === 'propose_contract')
      ?.enabled === true &&
    detail.allowedActions.find(
      (action) => action.id === 'communicate_contract_offer',
    )?.enabled === true;

  const toggleSelected = (playerId: string) =>
    setWorkspace((current) => ({
      ...current,
      selectedContractPlayerIds: current.selectedContractPlayerIds.includes(
        playerId,
      )
        ? current.selectedContractPlayerIds.filter((id) => id !== playerId)
        : [...current.selectedContractPlayerIds, playerId],
    }));

  const header = (
    <>
      <WorkspaceHeader
        area="Front Office"
        title="Contracts"
        detail="Contract board"
        facts={[
          { label: 'Deals', value: String(rows.length) },
          {
            label: 'Final year',
            value: String(
              rows.filter((row) => row.contract?.yearsRemaining === 1).length,
            ),
          },
          {
            label: 'Selected',
            value: String(workspace.selectedContractPlayerIds.length),
          },
        ]}
      />
      <FrontOfficeAreaNav active="Contracts" />
      {product.error !== null && (
        <StatusLine tone="warning" label={product.error.message} />
      )}
      {roster === null ? (
        <StatusLine tone="neutral" label="Contracts are loading." />
      ) : (
        <WorkspacePanel
          title="Contract board"
          detail={`${workspace.selectedContractPlayerIds.length} selected`}
        />
      )}
    </>
  );

  const footer =
    detail === null ? null : (
      <>
        <WorkspacePanel
          title={`${detail.player.name} | ${detail.player.primaryRole}`}
          detail="Contract detail"
        />
        {detail.contract === null ? (
          <Txt tone="dim">No active contract.</Txt>
        ) : (
          <View style={{ gap: tokens.space.xs }}>
            <Txt>
              Signed {detail.contract.signedAt} | Through{' '}
              {detail.contract.finalSeason} | {detail.contract.yearsRemaining}{' '}
              years remaining
            </Txt>
            {detail.contract.capChargeBySeason?.map((charge) => (
              <Txt key={charge.season}>
                {charge.season} cap charge: {money(charge.amount)}
              </Txt>
            ))}
          </View>
        )}

        {detail.ownOffers.length > 0 && (
          <>
            <WorkspacePanel title="Live / Recent Offers" />
            {detail.ownOffers.map((offer) => (
              <View
                key={`${offer.offerId}:${offer.revision}`}
                style={{ paddingVertical: tokens.space.xs }}
              >
                <Txt>{contractOfferSummary(offer)}</Txt>
                {offer.communicated.length > 0 && (
                  <Txt tone="dim">
                    Player side: {offer.communicated.map(humanize).join(', ')}
                  </Txt>
                )}
              </View>
            ))}
          </>
        )}

        <WorkspacePanel title="Offer Builder" />
        <ContractOfferEditor
          key={detail.player.playerId}
          playerId={detail.player.playerId}
          rules={detail.offerRules}
          targetRosterStatus={detail.player.rosterStatus ?? 'active'}
          disabled={product.busy || !canOffer}
          onSubmit={(draft) => void product.submitContractOffer(draft)}
        />

        <WorkspacePanel
          title="Staff reports"
          detail={`${detail.staffAssessments.staffViews.currentCount} report${detail.staffAssessments.staffViews.currentCount === 1 ? '' : 's'}`}
        />
        {detail.staffAssessments.disagreements.length > 0 ? (
          detail.staffAssessments.disagreements.map((item) => (
            <Txt key={item.topicKey}>
              Disagreement: {humanize(item.topicKey)}
            </Txt>
          ))
        ) : (
          <Txt tone="dim">Staff are aligned here.</Txt>
        )}

        {detail.releaseConsequencesUnavailableReason !== undefined && (
          <>
            <WorkspacePanel title="Release blocked" />
            <StatusLine
              tone="warning"
              label="Release impact isn't available for this contract yet. The move stays blocked rather than guessing at the cap hit."
            />
          </>
        )}

        {detail.releaseConsequences !== null && (
          <>
            <WorkspacePanel title="If Released Today" />
            {detail.releaseConsequences.deadCapBySeason.length === 0 ? (
              <Txt>No dead cap.</Txt>
            ) : (
              detail.releaseConsequences.deadCapBySeason.map((dead) => (
                <Txt key={dead.season}>
                  {dead.season} dead cap: {money(dead.amount)}
                </Txt>
              ))
            )}
            <Txt>
              Guaranteed cash due:{' '}
              {money(detail.releaseConsequences.guaranteedCashDue)}
            </Txt>
          </>
        )}

        <WorkspacePanel title="What you can do" />
        {detail.allowedActions.map((action) => (
          <Txt key={action.id} tone={action.enabled ? 'text' : 'dim'}>
            {humanize(action.id)}
            {actionDisabledText(action) === null
              ? ''
              : ` | ${actionDisabledText(action)}`}
          </Txt>
        ))}

        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push(`/(tabs)/team/player/${detail.player.playerId}` as Href)
          }
          style={{
            minHeight: tokens.touch.min,
            justifyContent: 'center',
            marginTop: tokens.space.sm,
          }}
        >
          <Txt tone="accent">Open player profile</Txt>
        </Pressable>
      </>
    );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: tokens.color.base }}
      edges={['top']}
    >
      <FlatList
        data={rows}
        keyExtractor={(row) => row.playerId}
        renderItem={({ item: row }) => (
          <View
            style={{
              paddingVertical: tokens.space.sm,
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
              gap: tokens.space.xs,
            }}
          >
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected.has(row.playerId) }}
              onPress={() => toggleSelected(row.playerId)}
              style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
            >
              <Txt style={{ fontWeight: '700' }}>
                {selected.has(row.playerId) ? '[x] ' : ''}
                {row.name} | {row.primaryRole}
              </Txt>
              <Txt tone="dim">
                Through {row.contract?.finalSeason ?? 'Unknown'} |{' '}
                {humanize(row.rosterStatus)}
              </Txt>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setWorkspace((current) => ({
                  ...current,
                  anchorId: row.playerId,
                }))
              }
              style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
            >
              <Txt tone="accent">Inspect contract</Txt>
            </Pressable>
          </View>
        )}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={
          roster === null ? null : (
            <Txt tone="dim">No active contracts are available to review.</Txt>
          )
        }
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          paddingBottom: tokens.space.xxl,
        }}
      />
    </SafeAreaView>
  );
}
