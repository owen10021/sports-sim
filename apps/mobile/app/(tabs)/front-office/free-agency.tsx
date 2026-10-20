import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { WorkspaceHeader } from '../../../src/design/components/WorkspaceHeader';
import { WorkspacePanel } from '../../../src/design/components/WorkspacePanel';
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

export default function FreeAgencyRoute() {
  const product = useProduct();
  const board = product.freeAgencyBoard();
  const organizationId =
    product.preferences?.organizationId ?? board?.meta.organizationId ?? null;
  const hydrated = useRef<string | null>(null);
  const [workspace, setWorkspace] = useState<FrontOfficeWorkspaceState>({
    ...DEFAULT_FRONT_OFFICE_WORKSPACE_STATE,
    activeSubTab: 'free-agency',
  });

  useEffect(() => {
    if (organizationId === null || hydrated.current === organizationId) return;
    const restored = restoreFrontOfficeWorkspace(
      frontOfficeNavigationMemory,
      organizationId,
    );
    setWorkspace({
      ...(restored?.state ?? DEFAULT_FRONT_OFFICE_WORKSPACE_STATE),
      activeSubTab: 'free-agency',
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

  const pinned = new Set(workspace.freeAgencyTargetIds);
  const toggleTarget = (playerId: string) =>
    setWorkspace((current) => ({
      ...current,
      freeAgencyTargetIds: current.freeAgencyTargetIds.includes(playerId)
        ? current.freeAgencyTargetIds.filter((id) => id !== playerId)
        : [...current.freeAgencyTargetIds, playerId],
    }));
  const selectedCandidate = board?.candidates.find(
    (candidate) => candidate.playerId === workspace.anchorId,
  );
  const canOffer =
    board?.allowedActions.find(
      (action) => action.id === 'propose_free_agent_offer',
    )?.enabled === true &&
    board.allowedActions.find(
      (action) => action.id === 'communicate_free_agent_offer',
    )?.enabled === true;
  const canExecute =
    board?.allowedActions.find(
      (action) => action.id === 'execute_free_agent_offer',
    )?.enabled === true;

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
          title="Free Agency"
          detail={board?.meta.asOf ?? 'Market loading'}
          facts={[
            {
              label: 'Cap space',
              value:
                board?.capBySeason[0] === undefined
                  ? '—'
                  : money(board.capBySeason[0].space),
            },
            {
              label: 'Roster',
              value:
                board === null
                  ? '—'
                  : `${board.capacity.active.count}/${board.capacity.active.limit}`,
            },
            { label: 'Players', value: String(board?.candidates.length ?? 0) },
            {
              label: 'Live offers',
              value: String(board?.ownOffers.length ?? 0),
            },
          ]}
        />
        <FrontOfficeAreaNav active="Free Agency" />
        {product.error !== null && (
          <StatusLine tone="warning" label={product.error.message} />
        )}

        {board === null ? (
          <StatusLine
            tone="neutral"
            label="Free agency workspace unavailable until career setup is ready."
          />
        ) : (
          <>
            <WorkspacePanel title="Market State" detail={board.meta.asOf} />
            {board.allowedActions.map((action) => (
              <Txt key={action.id} tone={action.enabled ? 'text' : 'dim'}>
                {humanize(action.id)}
                {actionDisabledText(action) === null
                  ? ''
                  : ` | ${actionDisabledText(action)}`}
              </Txt>
            ))}
            {board.capBySeason[0] !== undefined && (
              <Txt>Current cap space: {money(board.capBySeason[0].space)}</Txt>
            )}
            <Txt>
              Active roster: {board.capacity.active.count}/
              {board.capacity.active.limit}
            </Txt>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: product.busy || !canOffer }}
              disabled={product.busy || !canOffer}
              onPress={() => void product.resolveFreeAgencyMarket()}
              style={({ pressed }) => ({
                minHeight: tokens.touch.min,
                justifyContent: 'center',
                opacity: product.busy || !canOffer ? 0.45 : pressed ? 0.7 : 1,
              })}
            >
              <Txt tone="accent">Resolve current market checkpoint</Txt>
            </Pressable>

            <WorkspacePanel
              title="Your Live Offers"
              detail={`${board.ownOffers.length}`}
            />
            {board.ownOffers.length === 0 ? (
              <Txt tone="dim">No organization offers are recorded.</Txt>
            ) : (
              board.ownOffers.map((offer) => (
                <View
                  key={`${offer.offerId}:${offer.revision}`}
                  style={{
                    paddingVertical: tokens.space.sm,
                    borderBottomWidth: tokens.hairlineWidth,
                    borderBottomColor: tokens.color.hairline,
                  }}
                >
                  <Txt style={{ fontWeight: '700' }}>{offer.playerId}</Txt>
                  <Txt>{contractOfferSummary(offer)}</Txt>
                  <Txt tone="dim">
                    Priority {offer.priority}
                    {offer.contingencyGroupId === null
                      ? ''
                      : ` | Fallback group ${offer.contingencyGroupId}`}
                  </Txt>
                  {offer.communicated.length > 0 && (
                    <Txt tone="dim">
                      Player side: {offer.communicated.map(humanize).join(', ')}
                    </Txt>
                  )}
                  {(offer.status === 'communicated' ||
                    offer.status === 'countered') && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={product.busy}
                      onPress={() =>
                        void product.withdrawContractOffer(
                          offer.offerId,
                          offer.revision,
                        )
                      }
                      style={{
                        minHeight: tokens.touch.min,
                        justifyContent: 'center',
                      }}
                    >
                      <Txt tone="accent">Withdraw offer</Txt>
                    </Pressable>
                  )}
                  {offer.status === 'accepted_pending_commit' && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={product.busy || !canExecute}
                      onPress={() =>
                        void product.commitContractSigning(
                          offer.offerId,
                          offer.revision,
                        )
                      }
                      style={{
                        minHeight: tokens.touch.min,
                        justifyContent: 'center',
                      }}
                    >
                      <Txt tone="accent">Finalize signing</Txt>
                    </Pressable>
                  )}
                </View>
              ))
            )}

            {board.fallbackGroups.length > 0 && (
              <>
                <WorkspacePanel title="Fallback Groups" />
                {board.fallbackGroups.map((group) => (
                  <Txt key={group.contingencyGroupId}>
                    {group.contingencyGroupId}: {group.offerIds.length}{' '}
                    alternative offer{group.offerIds.length === 1 ? '' : 's'}
                  </Txt>
                ))}
              </>
            )}

            <WorkspacePanel
              title="GM Review List"
              detail={`${workspace.freeAgencyTargetIds.length} pinned`}
            />
            <StatusLine
              tone="neutral"
              label="Pinned targets are workspace intent only. They do not create offers, mandates or market actions by themselves."
            />
            {board.candidates.slice(0, 40).map((candidate) => (
              <View
                key={candidate.playerId}
                style={{
                  paddingVertical: tokens.space.sm,
                  borderBottomWidth: tokens.hairlineWidth,
                  borderBottomColor: tokens.color.hairline,
                  gap: tokens.space.xs,
                }}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: pinned.has(candidate.playerId),
                  }}
                  onPress={() => toggleTarget(candidate.playerId)}
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                  }}
                >
                  <Txt style={{ fontWeight: '700' }}>
                    {pinned.has(candidate.playerId) ? '* ' : ''}
                    {candidate.name} | {candidate.primaryRole}
                  </Txt>
                  <Txt tone="dim">Born {candidate.birthDate}</Txt>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    setWorkspace((current) => ({
                      ...current,
                      anchorId: candidate.playerId,
                    }))
                  }
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                  }}
                >
                  <Txt tone="accent">Build offer</Txt>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push(
                      `/(tabs)/team/player/${candidate.playerId}` as Href,
                    )
                  }
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                  }}
                >
                  <Txt tone="accent">Open player profile</Txt>
                </Pressable>
              </View>
            ))}

            {selectedCandidate !== undefined && (
              <>
                <WorkspacePanel
                  title={`Offer: ${selectedCandidate.name}`}
                  detail={selectedCandidate.primaryRole}
                />
                <ContractOfferEditor
                  key={selectedCandidate.playerId}
                  playerId={selectedCandidate.playerId}
                  rules={board.offerRules}
                  targetRosterStatus="active"
                  disabled={product.busy || !canOffer}
                  onSubmit={(draft) => void product.submitContractOffer(draft)}
                />
              </>
            )}

            <WorkspacePanel
              title="Communications"
              detail={`${board.communications.length}`}
            />
            {board.communications.length === 0 ? (
              <Txt tone="dim">
                No player-side response has been communicated yet.
              </Txt>
            ) : (
              board.communications.map((communication) => (
                <Txt
                  key={`${communication.offerId}:${communication.offerRevision}:${communication.createdAt}`}
                >
                  {humanize(communication.disposition)} |{' '}
                  {communication.communicated.map(humanize).join(', ') ||
                    'No detail communicated'}
                </Txt>
              ))
            )}

            <WorkspacePanel
              title="Reserved Commitments"
              detail={`${board.reservations.length}`}
            />
            {board.reservations.map((reservation) => (
              <View
                key={reservation.reservationId}
                style={{ paddingVertical: tokens.space.xs }}
              >
                <Txt>
                  {humanize(reservation.sourceKind)} |{' '}
                  {reservation.sourceRecordId}
                </Txt>
                {reservation.capBySeason.map((charge) => (
                  <Txt key={charge.season} tone="dim">
                    {charge.season}: {money(charge.amount)} reserved
                  </Txt>
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
