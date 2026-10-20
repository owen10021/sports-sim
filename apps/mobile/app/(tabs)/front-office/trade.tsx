import type {
  AcquisitionAssetRef,
  PackageFTradeWorkspaceView,
  TradePackageV1,
} from '@sport-sim/sim-core';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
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
  reconcileTradeAssets,
  restoreFrontOfficeWorkspace,
  saveFrontOfficeWorkspace,
  type FrontOfficeWorkspaceState,
} from '../../../src/frontOffice/workspaceState';
import { useProduct } from '../../../src/product/ProductProvider';

const assetKey = (asset: AcquisitionAssetRef): string =>
  asset.kind === 'player_rights'
    ? `player_rights:${asset.playerId}:${asset.rightsId}`
    : `draft_pick:${asset.pickId}`;

const ownerOf = (
  view: PackageFTradeWorkspaceView,
  asset: AcquisitionAssetRef,
): string | null => {
  if (asset.kind === 'player_rights')
    return (
      view.publicContext.players.find(
        (player) => player.playerId === asset.playerId,
      )?.holderOrganizationId ?? null
    );
  return (
    view.publicContext.picks.find((pick) => pick.pickId === asset.pickId)
      ?.ownerOrganizationId ?? null
  );
};

const assetLabel = (
  view: PackageFTradeWorkspaceView,
  asset: AcquisitionAssetRef,
): string => {
  if (asset.kind === 'draft_pick') {
    const pick = view.publicContext.picks.find(
      (item) => item.pickId === asset.pickId,
    );
    return pick === undefined
      ? `Pick ${asset.pickId}`
      : `${pick.season} R${pick.round}${pick.slot === null ? '' : ` #${pick.slot}`}`;
  }
  const player = view.publicContext.players.find(
    (item) => item.playerId === asset.playerId,
  );
  return player === undefined
    ? asset.playerId
    : `${player.primaryRole} | ${asset.playerId}`;
};

function toggle(list: readonly string[], value: string): readonly string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function buildDraft(
  view: PackageFTradeWorkspaceView,
  state: FrontOfficeWorkspaceState,
): TradePackageV1 | null {
  const counterparty = state.trade.counterpartyOrganizationId;
  if (counterparty === null) return null;
  const byKey = new Map(
    [...view.ownAssetRefs, ...view.candidateAssetRefs].map((asset) => [
      assetKey(asset),
      asset,
    ]),
  );
  const own = state.trade.ownAssetKeys
    .map((key) => byKey.get(key))
    .filter((asset): asset is AcquisitionAssetRef => asset !== undefined);
  const theirs = state.trade.counterpartyAssetKeys
    .map((key) => byKey.get(key))
    .filter((asset): asset is AcquisitionAssetRef => asset !== undefined);
  if (own.length + theirs.length === 0) return null;
  return {
    organizationAId: view.meta.organizationId,
    organizationBId: counterparty as TradePackageV1['organizationBId'],
    assetsFromA: own,
    assetsFromB: theirs,
    validity: { expiresAt: state.trade.expiresAt },
    contingencies: {},
  };
}

function AssetRow({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: tokens.touch.min,
        justifyContent: 'center',
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Txt>
        {selected ? '[x] ' : ''}
        {label}
      </Txt>
    </Pressable>
  );
}

export default function TradeRoute() {
  const product = useProduct();
  const base = product.tradeWorkspace(null);
  const organizationId =
    product.preferences?.organizationId ?? base?.meta.organizationId ?? null;
  const hydrated = useRef<string | null>(null);
  const [workspace, setWorkspace] = useState<FrontOfficeWorkspaceState>({
    ...DEFAULT_FRONT_OFFICE_WORKSPACE_STATE,
    activeSubTab: 'trade',
  });

  useEffect(() => {
    if (organizationId === null || hydrated.current === organizationId) return;
    const restored = restoreFrontOfficeWorkspace(
      frontOfficeNavigationMemory,
      organizationId,
    );
    setWorkspace({
      ...(restored?.state ?? DEFAULT_FRONT_OFFICE_WORKSPACE_STATE),
      activeSubTab: 'trade',
    });
    hydrated.current = organizationId;
  }, [organizationId]);

  const inventory = useMemo(() => {
    if (base === null)
      return { ownAssetKeys: [], counterpartyAssetKeys: [], playerIds: [] };
    return {
      ownAssetKeys: base.ownAssetRefs.map(assetKey),
      counterpartyAssetKeys: base.candidateAssetRefs.map(assetKey),
      playerIds: base.publicContext.players.map((player) => player.playerId),
    };
  }, [base]);
  const safeWorkspace = useMemo(
    () => reconcileTradeAssets(workspace, inventory),
    [inventory, workspace],
  );
  const draft = base === null ? null : buildDraft(base, safeWorkspace);
  const view = draft === null ? base : product.tradeWorkspace(draft);

  useEffect(() => {
    if (organizationId !== null)
      saveFrontOfficeWorkspace(
        frontOfficeNavigationMemory,
        organizationId,
        safeWorkspace,
        0,
      );
  }, [organizationId, safeWorkspace]);

  const counterpartyAssets = useMemo(() => {
    if (base === null) return [];
    return base.candidateAssetRefs.filter((asset) => {
      const owner = ownerOf(base, asset);
      return (
        safeWorkspace.trade.counterpartyOrganizationId === null ||
        owner === safeWorkspace.trade.counterpartyOrganizationId
      );
    });
  }, [base, safeWorkspace.trade.counterpartyOrganizationId]);

  const pickCounterpartyAsset = (asset: AcquisitionAssetRef) => {
    if (base === null) return;
    const key = assetKey(asset);
    const owner = ownerOf(base, asset);
    if (owner === null) return;
    setWorkspace((current) => {
      const sameClub = current.trade.counterpartyOrganizationId === owner;
      return {
        ...current,
        trade: {
          ...current.trade,
          counterpartyOrganizationId: owner,
          counterpartyAssetKeys: toggle(
            sameClub ? current.trade.counterpartyAssetKeys : [],
            key,
          ),
          comparisonPlayerId:
            asset.kind === 'player_rights'
              ? asset.playerId
              : current.trade.comparisonPlayerId,
        },
      };
    });
  };

  const selectedOwnPlayer = base?.ownAssetRefs.find(
    (asset) =>
      asset.kind === 'player_rights' &&
      safeWorkspace.trade.ownAssetKeys.includes(assetKey(asset)),
  );
  const comparison =
    selectedOwnPlayer?.kind === 'player_rights' &&
    safeWorkspace.trade.comparisonPlayerId !== null
      ? product.comparePlayers(
          selectedOwnPlayer.playerId,
          safeWorkspace.trade.comparisonPlayerId,
        )
      : null;
  const selectedCounterpartyAsset = view?.candidateAssetRefs.find((asset) =>
    safeWorkspace.trade.counterpartyAssetKeys.includes(assetKey(asset)),
  );
  const selectedCounterpartyOrganization =
    view !== null &&
    view !== undefined &&
    selectedCounterpartyAsset !== undefined
      ? ownerOf(view, selectedCounterpartyAsset)
      : null;
  const inquiryAction = view?.allowedActions.find(
    (action) => action.id === 'start_trade_inquiry',
  );
  const proposeAction = view?.allowedActions.find(
    (action) => action.id === 'propose_trade',
  );
  const canSendTrade =
    draft !== null &&
    view?.draft !== null &&
    view?.draft !== undefined &&
    view.draft.packageProblems.length === 0 &&
    view.draft.capacityProblems.length === 0 &&
    proposeAction?.enabled === true &&
    inquiryAction?.enabled === true;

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
          title="Trade Center"
          detail={view?.meta.asOf ?? 'Market loading'}
          facts={[
            {
              label: 'Your assets',
              value: String(view?.ownAssetRefs.length ?? 0),
            },
            {
              label: 'Other assets',
              value: String(view?.candidateAssetRefs.length ?? 0),
            },
            {
              label: 'Selected',
              value: String(
                safeWorkspace.trade.ownAssetKeys.length +
                  safeWorkspace.trade.counterpartyAssetKeys.length,
              ),
            },
            {
              label: 'Responses',
              value: String(
                (view?.inquiryResponses.length ?? 0) +
                  (view?.offerResponses.length ?? 0),
              ),
            },
          ]}
        />
        <FrontOfficeAreaNav active="Trade" />
        {product.error !== null && (
          <StatusLine tone="warning" label={product.error.message} />
        )}
        {view === null ? (
          <StatusLine
            tone="neutral"
            label="Trade workspace unavailable until the career is ready."
          />
        ) : (
          <>
            <WorkspacePanel
              title="Your Assets"
              detail={`${view.ownAssetRefs.length} available`}
            />
            {view.ownAssetRefs.map((asset) => (
              <AssetRow
                key={assetKey(asset)}
                label={assetLabel(view, asset)}
                selected={safeWorkspace.trade.ownAssetKeys.includes(
                  assetKey(asset),
                )}
                onPress={() =>
                  setWorkspace((current) => ({
                    ...current,
                    trade: {
                      ...current.trade,
                      ownAssetKeys: toggle(
                        current.trade.ownAssetKeys,
                        assetKey(asset),
                      ),
                    },
                  }))
                }
              />
            ))}

            <WorkspacePanel
              title="Counterparty Assets"
              detail={
                safeWorkspace.trade.counterpartyOrganizationId ??
                'Choose a club by choosing an asset'
              }
            />
            {counterpartyAssets.slice(0, 24).map((asset) => (
              <AssetRow
                key={assetKey(asset)}
                label={`${ownerOf(view, asset) ?? 'Unknown'} | ${assetLabel(view, asset)}`}
                selected={safeWorkspace.trade.counterpartyAssetKeys.includes(
                  assetKey(asset),
                )}
                onPress={() => pickCounterpartyAsset(asset)}
              />
            ))}

            <WorkspacePanel title="Package Impact" />
            {view.draft === null ? (
              <Txt tone="dim">
                Select at least one asset to start a local what-if. Nothing is
                submitted yet.
              </Txt>
            ) : (
              <View style={{ gap: tokens.space.xs }}>
                <Txt>
                  Incoming assets: {view.draft.ownImpact.incomingAssets.length}{' '}
                  | Outgoing assets:{' '}
                  {view.draft.ownImpact.outgoingAssets.length}
                </Txt>
                {view.draft.ownImpact.capDeltaBySeason.map((delta) => (
                  <Txt key={delta.season}>
                    {delta.season}: {delta.delta >= 0 ? '+' : '-'}
                    {money(Math.abs(delta.delta))} cap
                  </Txt>
                ))}
                {view.draft.packageProblems.map((problem) => (
                  <StatusLine
                    key={`${problem.code}:${problem.asset ?? ''}`}
                    tone="warning"
                    label={problem.message}
                  />
                ))}
                {view.draft.capacityProblems.map((problem) => (
                  <StatusLine
                    key={`${problem.organizationId}:${problem.message}`}
                    tone="warning"
                    label={problem.message}
                  />
                ))}
                <StatusLine
                  tone="neutral"
                  label="This is a local preview only. No inquiry, offer, event or RNG draw has occurred."
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{
                    disabled: !canSendTrade || product.busy,
                  }}
                  disabled={!canSendTrade || product.busy}
                  onPress={() => {
                    if (draft !== null) void product.postTradeOffer(draft);
                  }}
                  style={({ pressed }) => ({
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                    opacity:
                      !canSendTrade || product.busy ? 0.45 : pressed ? 0.7 : 1,
                  })}
                >
                  <Txt tone="accent">Send trade proposal</Txt>
                </Pressable>
              </View>
            )}

            {comparison !== null && (
              <>
                <WorkspacePanel title="Player Comparison" />
                <Txt style={{ fontWeight: '700' }}>
                  {comparison.left.snapshot.name} vs{' '}
                  {comparison.right.snapshot.name}
                </Txt>
                {comparison.rows.slice(0, 10).map((row) => (
                  <View
                    key={row.key}
                    style={{
                      paddingVertical: tokens.space.xs,
                      borderBottomWidth: tokens.hairlineWidth,
                      borderBottomColor: tokens.color.hairline,
                    }}
                  >
                    <Txt variant="caption" tone="dim">
                      {humanize(row.key)}
                    </Txt>
                    <Txt>
                      {String(row.left ?? 'Unknown')} |{' '}
                      {String(row.right ?? 'Unknown')}
                    </Txt>
                  </View>
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (safeWorkspace.trade.comparisonPlayerId !== null)
                      router.push(
                        `/(tabs)/team/player/${safeWorkspace.trade.comparisonPlayerId}` as Href,
                      );
                  }}
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                  }}
                >
                  <Txt tone="accent">Open candidate profile</Txt>
                </Pressable>
              </>
            )}

            <WorkspacePanel
              title="Market Communication"
              detail={`${view.inquiryResponses.length + view.offerResponses.length} responses`}
            />
            <Pressable
              accessibilityRole="button"
              disabled={
                product.busy ||
                selectedCounterpartyAsset === undefined ||
                selectedCounterpartyOrganization === null ||
                inquiryAction?.enabled !== true
              }
              onPress={() => {
                if (
                  selectedCounterpartyAsset !== undefined &&
                  selectedCounterpartyOrganization !== null
                )
                  void product.marketInquiry(
                    selectedCounterpartyOrganization,
                    selectedCounterpartyAsset,
                    'seek',
                  );
              }}
              style={({ pressed }) => ({
                minHeight: tokens.touch.min,
                justifyContent: 'center',
                opacity:
                  product.busy ||
                  selectedCounterpartyAsset === undefined ||
                  selectedCounterpartyOrganization === null ||
                  inquiryAction?.enabled !== true
                    ? 0.45
                    : pressed
                      ? 0.7
                      : 1,
              })}
            >
              <Txt tone="accent">Ask club about selected asset</Txt>
            </Pressable>
            {inquiryAction?.disabledReason !== null &&
              inquiryAction?.disabledReason !== undefined && (
                <Txt tone="dim">
                  Inquiry unavailable: {humanize(inquiryAction.disabledReason)}
                </Txt>
              )}
            {view.inquiryResponses.map((response) => (
              <Txt key={`${response.inquiryId}:${response.createdAt}`}>
                {response.respondingOrganizationId}: {humanize(response.band)}
              </Txt>
            ))}
            {view.offerResponses.map((response) => (
              <Txt
                key={`${response.offerId}:${response.offerRevision}:${response.createdAt}`}
              >
                {response.respondingOrganizationId}:{' '}
                {humanize(response.disposition)}
                {response.communicated.length > 0
                  ? ` | ${response.communicated.map(humanize).join(', ')}`
                  : ''}
              </Txt>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
