import type { AcquisitionAssetRef } from '@sport-sim/sim-core';
import { router, type Href } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { draftBoardNavigationMemory } from '../../../src/draft/draftBoardMemory';
import {
  DEFAULT_WAR_ROOM_STATE,
  reconcileWarRoomState,
  restoreWarRoomState,
  saveWarRoomState,
  toggleWarRoomComparison,
  type WarRoomState,
} from '../../../src/draft/warRoomController';
import { FrontOfficeAreaNav } from '../../../src/frontOffice/FrontOfficeAreaNav';
import { useProduct } from '../../../src/product/ProductProvider';

const humanize = (value: string): string =>
  value.replaceAll('_', ' ').replace(/\b\w/g, (char) => char.toUpperCase());

const assetKey = (asset: AcquisitionAssetRef): string =>
  asset.kind === 'draft_pick'
    ? `draft_pick:${asset.pickId}`
    : `player_rights:${asset.playerId}:${asset.rightsId}`;

export default function DraftRoute() {
  const product = useProduct();
  const view = product.warRoom();
  const organizationId =
    product.preferences?.organizationId ?? view?.meta.organizationId ?? null;
  const initial =
    organizationId === null
      ? null
      : restoreWarRoomState(draftBoardNavigationMemory, organizationId);
  const [workspace, setWorkspace] = useState<WarRoomState>(
    initial?.state ?? DEFAULT_WAR_ROOM_STATE,
  );
  const scrollOffset = useRef(initial?.scrollOffset ?? 0);

  const draftedIds = useMemo(
    () =>
      new Set(
        view?.session?.selections.map((selection) => selection.playerId) ?? [],
      ),
    [view],
  );
  const availableProspectIds = useMemo(
    () =>
      view?.boardTiers
        .flatMap((tier) => tier.prospects)
        .filter((prospect) => !draftedIds.has(prospect.playerId))
        .map((prospect) => prospect.playerId) ?? [],
    [draftedIds, view],
  );
  const safe = reconcileWarRoomState(workspace, availableProspectIds);
  const query = safe.query.trim().toLocaleLowerCase('en-US');
  const roleOptions = useMemo(
    () =>
      [
        ...new Set(
          view?.boardTiers
            .flatMap((tier) => tier.prospects)
            .map((prospect) => prospect.roleProjection)
            .filter((role): role is string => role !== null) ?? [],
        ),
      ].sort(),
    [view],
  );
  const tiers =
    view?.boardTiers
      .filter((tier) => safe.tierFocus === null || tier.tier === safe.tierFocus)
      .map((tier) => ({
        ...tier,
        prospects: tier.prospects.filter((prospect) => {
          if (draftedIds.has(prospect.playerId)) return false;
          if (
            safe.positionFilter !== 'all' &&
            prospect.roleProjection !== safe.positionFilter
          )
            return false;
          if (query.length === 0) return true;
          return [
            prospect.playerName,
            prospect.roleProjection ?? '',
            String(prospect.boardTier),
          ]
            .join(' ')
            .toLocaleLowerCase('en-US')
            .includes(query);
        }),
      })) ?? [];
  const selectedProspect =
    view?.boardTiers
      .flatMap((tier) => tier.prospects)
      .find(
        (prospect) =>
          prospect.playerId === safe.boardAnchorPlayerId &&
          !draftedIds.has(prospect.playerId),
      ) ?? null;
  const ownOnClock =
    view?.currentPick?.organizationId !== undefined &&
    view.currentPick.organizationId === organizationId;
  const organizationName = (id: string): string =>
    product.directory?.organizations.find(
      (organization) => organization.organizationId === id,
    )?.name ?? 'Unknown club';
  const roleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of view?.rosterContext ?? [])
      counts.set(row.primaryRole, (counts.get(row.primaryRole) ?? 0) + 1);
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [view]);

  const persist = (next: WarRoomState = safe) => {
    if (organizationId !== null)
      saveWarRoomState(
        draftBoardNavigationMemory,
        organizationId,
        next,
        scrollOffset.current,
      );
  };

  const chooseProspect = (playerId: string) => {
    const next = { ...safe, boardAnchorPlayerId: playerId };
    setWorkspace(next);
    persist(next);
  };

  const openProspect = (playerId: string) => {
    const next = { ...safe, boardAnchorPlayerId: playerId };
    setWorkspace(next);
    persist(next);
    router.push(`/(tabs)/front-office/prospect/${playerId}` as Href);
  };

  const season =
    safe.historySeason ??
    view?.nextUserPick?.season ??
    view?.remainingOwnedCapital[0]?.season ??
    null;
  const latestOffer = view?.tradeContext.offers.at(-1) ?? null;
  const latestInquiry = view?.tradeContext.inquiries.at(-1) ?? null;
  const activeTradeOrganizationId =
    latestOffer === null
      ? (latestInquiry?.contactedOrganizationId ??
        safe.activeTradeOrganizationId)
      : latestOffer.proposerOrganizationId === organizationId
        ? latestOffer.counterpartyOrganizationId
        : latestOffer.proposerOrganizationId;
  const activeTradeAssetKeys =
    latestOffer !== null
      ? [
          ...latestOffer.package.assetsFromA,
          ...latestOffer.package.assetsFromB,
        ].map(assetKey)
      : latestInquiry === null
        ? safe.activeTradeAssetKeys
        : [assetKey(latestInquiry.asset)];

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: tokens.color.base }}
      edges={['top']}
    >
      <ScrollView
        onScroll={(event) => {
          scrollOffset.current = Math.max(0, event.nativeEvent.contentOffset.y);
        }}
        onMomentumScrollEnd={() => persist()}
        scrollEventThrottle={32}
        contentOffset={{ x: 0, y: initial?.scrollOffset ?? 0 }}
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          paddingBottom: tokens.space.xxl,
        }}
      >
        <View style={{ gap: tokens.space.xs, paddingTop: tokens.space.sm }}>
          <Txt variant="display" accessibilityRole="header">
            Draft War Room
          </Txt>
          <Txt tone="dim">
            Board belief, roster context and league flow in one place. No
            acceptance meter. No hidden true grade.
          </Txt>
        </View>
        <FrontOfficeAreaNav active="Draft" />
        {product.error !== null && (
          <StatusLine tone="warning" label={product.error.message} />
        )}
        {view === null ? (
          <StatusLine
            tone="neutral"
            label="War Room unavailable until the career is ready."
          />
        ) : (
          <>
            <SectionHeader title="On the clock" />
            {view.currentPick === null ? (
              <Txt tone="dim">No live pick is waiting.</Txt>
            ) : (
              <Txt style={{ fontWeight: '700' }}>
                Round {view.currentPick.round}
                {view.currentPick.slot === null
                  ? ''
                  : ` · Pick ${view.currentPick.slot}`}{' '}
                · {organizationName(view.currentPick.organizationId)}
              </Txt>
            )}
            <Txt tone="dim">
              The draft waits for an authoritative selection. There is no
              wall-clock simulation.
            </Txt>

            <SectionHeader title="Your next pick" />
            {view.nextUserPick === null ? (
              <Txt tone="dim">
                No remaining pick is currently scheduled for your club.
              </Txt>
            ) : (
              <Txt>
                {view.nextUserPick.season} · Round {view.nextUserPick.round}
                {view.nextUserPick.slot === null
                  ? ''
                  : ` · Pick ${view.nextUserPick.slot}`}
              </Txt>
            )}
            <Txt tone="dim">
              Remaining owned capital: {view.remainingOwnedCapital.length} picks
            </Txt>

            <SectionHeader title="Roster context" />
            <Txt tone="dim">
              {view.rosterContext.length} players currently on the organization
              roster.
            </Txt>
            {roleCounts.slice(0, 12).map(([role, count]) => (
              <Txt key={role}>
                {role}: {count}
              </Txt>
            ))}

            <SectionHeader title="Board controls" />
            <TextInput
              accessibilityLabel="Search draft board"
              placeholder="Search prospect or projected role"
              placeholderTextColor={tokens.color.textDim}
              value={safe.query}
              onChangeText={(queryText) =>
                setWorkspace({ ...safe, query: queryText })
              }
              onEndEditing={() => persist()}
              style={{
                minHeight: tokens.touch.min,
                color: tokens.color.text,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                paddingVertical: tokens.space.xs,
              }}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: safe.positionFilter === 'all' }}
                onPress={() => {
                  const next = { ...safe, positionFilter: 'all' };
                  setWorkspace(next);
                  persist(next);
                }}
                style={{
                  minHeight: tokens.touch.min,
                  justifyContent: 'center',
                  paddingHorizontal: tokens.space.sm,
                }}
              >
                <Txt tone={safe.positionFilter === 'all' ? 'accent' : 'dim'}>
                  All roles
                </Txt>
              </Pressable>
              {roleOptions.map((role) => (
                <Pressable
                  key={role}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: safe.positionFilter === role,
                  }}
                  onPress={() => {
                    const next = { ...safe, positionFilter: role };
                    setWorkspace(next);
                    persist(next);
                  }}
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                    paddingHorizontal: tokens.space.sm,
                  }}
                >
                  <Txt tone={safe.positionFilter === role ? 'accent' : 'dim'}>
                    {role}
                  </Txt>
                </Pressable>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const next = {
                  ...safe,
                  tierFocus: safe.tierFocus === null ? 1 : null,
                };
                setWorkspace(next);
                persist(next);
              }}
              style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
            >
              <Txt tone="accent">
                {safe.tierFocus === null ? 'Focus Tier 1' : 'Show all tiers'}
              </Txt>
            </Pressable>

            <SectionHeader
              title="Board"
              detail={`${availableProspectIds.length} available`}
            />
            {tiers.map((tier) => (
              <View key={tier.tier} accessibilityRole="list">
                <Txt variant="title" accessibilityRole="header">
                  Tier {tier.tier}
                </Txt>
                {tier.prospects.length === 0 ? (
                  <Txt tone="dim">No available prospects match this view.</Txt>
                ) : (
                  tier.prospects.map((prospect) => {
                    const selected =
                      selectedProspect?.playerId === prospect.playerId;
                    return (
                      <Pressable
                        key={prospect.playerId}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${prospect.playerName}, tier ${prospect.boardTier}, ${prospect.roleProjection ?? 'role unresolved'}, ${humanize(prospect.needPriority)} need`}
                        onPress={() => chooseProspect(prospect.playerId)}
                        style={({ pressed }) => ({
                          minHeight: tokens.touch.min,
                          paddingVertical: tokens.space.sm,
                          borderBottomWidth: tokens.hairlineWidth,
                          borderBottomColor: tokens.color.hairline,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <Txt style={{ fontWeight: selected ? '800' : '700' }}>
                          {selected ? 'Selected · ' : ''}
                          {prospect.playerName}
                        </Txt>
                        <Txt tone="dim">
                          {prospect.roleProjection ?? 'Role unresolved'} ·{' '}
                          {humanize(prospect.needPriority)} need ·{' '}
                          {humanize(prospect.selectionRecommendation)}
                        </Txt>
                      </Pressable>
                    );
                  })
                )}
              </View>
            ))}

            <SectionHeader
              title="Staff views"
              detail={
                selectedProspect === null
                  ? undefined
                  : `${selectedProspect.staffAdvocacy.length} current`
              }
            />
            {selectedProspect === null ? (
              <Txt tone="dim">
                Select a prospect from the board to inspect attributed staff
                views.
              </Txt>
            ) : selectedProspect.staffAdvocacy.length === 0 ? (
              <StatusLine
                tone="neutral"
                label="No current staff belief supports a War Room advocacy call here. The app will not manufacture one."
              />
            ) : (
              selectedProspect.staffAdvocacy.map((advocacy) => (
                <View
                  key={advocacy.beliefId}
                  style={{
                    paddingVertical: tokens.space.xs,
                    borderBottomWidth: tokens.hairlineWidth,
                    borderBottomColor: tokens.color.hairline,
                  }}
                >
                  <Txt style={{ fontWeight: '700' }}>{advocacy.personName}</Txt>
                  <Txt>
                    {humanize(advocacy.assessmentType)} ·{' '}
                    {humanize(advocacy.confidence)} confidence
                  </Txt>
                  <Txt tone="dim">Formed {advocacy.formedAt}</Txt>
                </View>
              ))
            )}

            <SectionHeader title="Actions" />
            {selectedProspect === null ? (
              <Txt tone="dim">Select a prospect before taking an action.</Txt>
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openProspect(selectedProspect.playerId)}
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                  }}
                >
                  <Txt tone="accent">Open prospect profile</Txt>
                </Pressable>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: safe.comparisonPlayerIds.includes(
                      selectedProspect.playerId,
                    ),
                  }}
                  onPress={() => {
                    const next = toggleWarRoomComparison(
                      safe,
                      selectedProspect.playerId,
                    );
                    setWorkspace(next);
                    persist(next);
                  }}
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                  }}
                >
                  <Txt tone="accent">
                    {safe.comparisonPlayerIds.includes(
                      selectedProspect.playerId,
                    )
                      ? 'Remove from comparison'
                      : 'Add to comparison'}
                  </Txt>
                </Pressable>
                {ownOnClock ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: product.busy }}
                    disabled={product.busy}
                    onPress={() =>
                      void product.makeDraftSelection(selectedProspect.playerId)
                    }
                    style={{
                      minHeight: tokens.touch.min,
                      justifyContent: 'center',
                      opacity: product.busy ? 0.45 : 1,
                    }}
                  >
                    <Txt tone="accent">Draft {selectedProspect.playerName}</Txt>
                  </Pressable>
                ) : (
                  <Txt tone="dim">
                    Draft action appears only when your organization owns the
                    pick on the clock.
                  </Txt>
                )}
              </>
            )}

            {safe.comparisonPlayerIds.length === 2 &&
              (() => {
                const comparison = product.comparePlayers(
                  safe.comparisonPlayerIds[0]!,
                  safe.comparisonPlayerIds[1]!,
                );
                return comparison === null ? null : (
                  <>
                    <SectionHeader title="Comparison" />
                    <Txt style={{ fontWeight: '700' }}>
                      {comparison.left.snapshot.name} vs{' '}
                      {comparison.right.snapshot.name}
                    </Txt>
                    {comparison.rows.slice(0, 12).map((row) => (
                      <Txt key={row.key}>
                        {humanize(row.key)}: {String(row.left ?? 'Unknown')} ·{' '}
                        {String(row.right ?? 'Unknown')}
                      </Txt>
                    ))}
                  </>
                );
              })()}

            <SectionHeader
              title="Recent picks"
              detail={`${view.recentSelections.length}`}
            />
            {view.recentSelections.length === 0 ? (
              <Txt tone="dim">
                No selections have been made in this session.
              </Txt>
            ) : (
              view.recentSelections.map((selection) => (
                <Txt key={selection.selectionId}>
                  {selection.organizationName}: {selection.playerName}
                </Txt>
              ))
            )}

            <SectionHeader
              title="Trade activity"
              detail={`${view.tradeContext.inquiries.length + view.tradeContext.offers.length}`}
            />
            {activeTradeOrganizationId !== null && (
              <Txt tone="dim">
                Active context: {organizationName(activeTradeOrganizationId)}
              </Txt>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const next = {
                  ...safe,
                  activeTradeOrganizationId,
                  activeTradeAssetKeys,
                };
                setWorkspace(next);
                persist(next);
                router.push('/(tabs)/front-office/trade' as Href);
              }}
              style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
            >
              <Txt tone="accent">Open Trade Center</Txt>
            </Pressable>

            {season !== null && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const next = { ...safe, historySeason: season };
                  setWorkspace(next);
                  persist(next);
                  router.push(
                    `/(tabs)/front-office/draft-history/${season}` as Href,
                  );
                }}
                style={{
                  minHeight: tokens.touch.min,
                  justifyContent: 'center',
                }}
              >
                <Txt tone="accent">Open {season} Draft History</Txt>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
