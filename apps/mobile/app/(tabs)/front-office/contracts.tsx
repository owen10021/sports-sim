import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { FrontOfficeAreaNav } from '../../../src/frontOffice/FrontOfficeAreaNav';
import { ContractOfferEditor } from '../../../src/frontOffice/ContractOfferEditor';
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
        <View style={{ gap: tokens.space.xs, paddingTop: tokens.space.sm }}>
          <Txt variant="display" accessibilityRole="header">
            Contracts
          </Txt>
          <Txt tone="dim">
            Fast triage for routine business. Full structure when it matters.
          </Txt>
        </View>
        <FrontOfficeAreaNav active="Contracts" />
        {product.error !== null && (
          <StatusLine tone="warning" label={product.error.message} />
        )}

        {roster === null ? (
          <StatusLine
            tone="neutral"
            label="Contract workspace unavailable until career setup is ready."
          />
        ) : (
          <>
            <SectionHeader
              title="Triage"
              detail={`${workspace.selectedContractPlayerIds.length} selected`}
            />
            <StatusLine
              tone="neutral"
              label="Batch selection is a review queue only. Any future proposals are still submitted and validated per player."
            />
            {rows.map((row) => (
              <View
                key={row.playerId}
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
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                  }}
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
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                  }}
                >
                  <Txt tone="accent">Inspect contract</Txt>
                </Pressable>
              </View>
            ))}
          </>
        )}

        {detail !== null && (
          <>
            <SectionHeader
              title={`${detail.player.name} | ${detail.player.primaryRole}`}
              detail="Deep view"
            />
            {detail.contract === null ? (
              <Txt tone="dim">No active contract.</Txt>
            ) : (
              <View style={{ gap: tokens.space.xs }}>
                <Txt>
                  Signed {detail.contract.signedAt} | Through{' '}
                  {detail.contract.finalSeason} |{' '}
                  {detail.contract.yearsRemaining} years remaining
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
                <SectionHeader title="Live / Recent Offers" />
                {detail.ownOffers.map((offer) => (
                  <View
                    key={`${offer.offerId}:${offer.revision}`}
                    style={{ paddingVertical: tokens.space.xs }}
                  >
                    <Txt>{contractOfferSummary(offer)}</Txt>
                    {offer.communicated.length > 0 && (
                      <Txt tone="dim">
                        Player side:{' '}
                        {offer.communicated.map(humanize).join(', ')}
                      </Txt>
                    )}
                  </View>
                ))}
              </>
            )}

            <SectionHeader title="Offer Builder" />
            <ContractOfferEditor
              key={detail.player.playerId}
              playerId={detail.player.playerId}
              rules={detail.offerRules}
              targetRosterStatus={detail.player.rosterStatus ?? 'active'}
              disabled={product.busy || !canOffer}
              onSubmit={(draft) => void product.submitContractOffer(draft)}
            />

            <SectionHeader
              title="Staff Context"
              detail={`${detail.staffAssessments.staffViews.currentCount} current views`}
            />
            {detail.staffAssessments.disagreements.length > 0 ? (
              detail.staffAssessments.disagreements.map((item) => (
                <Txt key={item.topicKey}>
                  Disagreement: {humanize(item.topicKey)}
                </Txt>
              ))
            ) : (
              <Txt tone="dim">
                No current staff disagreement recorded for this player.
              </Txt>
            )}

            {detail.releaseConsequences !== null && (
              <>
                <SectionHeader title="If Released Today" />
                {detail.releaseConsequences.deadCapBySeason.length === 0 ? (
                  <Txt>No dead cap recorded.</Txt>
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

            <SectionHeader title="Authority" />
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
                router.push(
                  `/(tabs)/team/player/${detail.player.playerId}` as Href,
                )
              }
              style={{
                minHeight: tokens.touch.min,
                justifyContent: 'center',
                marginTop: tokens.space.sm,
              }}
            >
              <Txt tone="accent">Open canonical player profile</Txt>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
