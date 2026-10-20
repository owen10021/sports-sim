import type { PackageFRosterRow } from '@sport-sim/sim-core';
import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  View,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { ProductSurfaceProvider } from '../../../src/design/ProductSurfaceProvider';
import {
  footballDisplayName,
  roleLabel,
} from '../../../src/design/footballLanguage';
import { tokens } from '../../../src/design/tokens';
import { useProduct } from '../../../src/product/ProductProvider';
import {
  DEFAULT_ROSTER_STATE,
  filterRosterRows,
  reconcileRosterState,
  restoreRosterState,
  saveRosterState,
  sortRosterPositions,
  teamNavigationMemory,
  toggleRosterComparison,
  type RosterSort,
  type RosterState,
  type RosterStatusFilter,
} from '../../../src/team/rosterController';
import { availabilityPresentation } from '../../../src/team/playerPresenter';
import { RosterHeader } from '../../../src/team/RosterHeader';
import { RosterRow } from '../../../src/team/RosterRow';

const formatMoney = (value: number | null): string =>
  value === null
    ? '\u2014'
    : new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(value);

const signedThrough = (season: number | null | undefined): string =>
  season === null || season === undefined
    ? 'No current deal'
    : `Signed through ${season}`;

export default function TeamRosterRoute() {
  const product = useProduct();
  const roster = product.roster;
  const organizationId =
    product.preferences?.organizationId ?? roster?.meta.organizationId ?? null;

  const listRef = useRef<FlatList<PackageFRosterRow>>(null);
  const hydratedOrg = useRef<string | null>(null);
  const pendingRestoreOffset = useRef<number | null>(null);
  const scrollOffsetRef = useRef(0);
  const [workspace, setWorkspace] = useState<RosterState>(DEFAULT_ROSTER_STATE);
  const [comparisonMode, setComparisonMode] = useState(false);

  useEffect(() => {
    if (organizationId === null || roster === null) return;
    if (hydratedOrg.current === organizationId) return;
    const restored = restoreRosterState(teamNavigationMemory, organizationId);
    const next = reconcileRosterState(
      restored?.state ?? DEFAULT_ROSTER_STATE,
      roster.rows,
    );
    const restoredOffset = restored?.scrollOffset ?? 0;
    setWorkspace(next);
    scrollOffsetRef.current = restoredOffset;
    pendingRestoreOffset.current = restoredOffset > 0 ? restoredOffset : null;
    hydratedOrg.current = organizationId;
  }, [organizationId, roster]);

  const reconciledWorkspace = useMemo(
    () =>
      roster === null
        ? workspace
        : reconcileRosterState(workspace, roster.rows),
    [roster, workspace],
  );

  useEffect(() => {
    if (organizationId === null || hydratedOrg.current !== organizationId)
      return;
    saveRosterState(
      teamNavigationMemory,
      organizationId,
      reconciledWorkspace,
      scrollOffsetRef.current,
    );
  }, [organizationId, reconciledWorkspace]);

  const positions = useMemo(
    () =>
      roster === null
        ? []
        : sortRosterPositions([
            ...new Set(roster.rows.map((row) => row.primaryRole)),
          ]),
    [roster],
  );
  const rows = useMemo(
    () =>
      roster === null ? [] : filterRosterRows(roster.rows, reconciledWorkspace),
    [reconciledWorkspace, roster],
  );

  const comparison =
    reconciledWorkspace.comparisonIds.length === 2
      ? product.comparePlayers(
          reconciledWorkspace.comparisonIds[0]!,
          reconciledWorkspace.comparisonIds[1]!,
        )
      : null;

  const comparisonFacts =
    comparison === null
      ? []
      : [
          {
            key: 'contract',
            label: 'Contract',
            left: signedThrough(
              comparison.left.contractCareer.contract?.finalSeason,
            ),
            right: signedThrough(
              comparison.right.contractCareer.contract?.finalSeason,
            ),
          },
          {
            key: 'cap',
            label: 'Cap hit',
            left: formatMoney(
              comparison.left.contractCareer.contract?.capChargeBySeason?.[0]
                ?.amount ?? null,
            ),
            right: formatMoney(
              comparison.right.contractCareer.contract?.capChargeBySeason?.[0]
                ?.amount ?? null,
            ),
          },
          {
            key: 'availability',
            label: 'Availability',
            left: availabilityPresentation(
              comparison.left.snapshot.availability,
            ).label,
            right: availabilityPresentation(
              comparison.right.snapshot.availability,
            ).label,
          },
          {
            key: 'staff',
            label: 'Staff reports',
            left: String(comparison.left.snapshot.staffViews.currentCount),
            right: String(comparison.right.snapshot.staffViews.currentCount),
          },
          {
            key: 'games',
            label: 'Games',
            left: String(comparison.left.football.gamesPlayed),
            right: String(comparison.right.football.gamesPlayed),
          },
        ];

  const persistScrollPosition = useCallback(() => {
    if (organizationId === null || hydratedOrg.current !== organizationId)
      return;
    saveRosterState(
      teamNavigationMemory,
      organizationId,
      reconciledWorkspace,
      scrollOffsetRef.current,
    );
  }, [organizationId, reconciledWorkspace]);

  const rememberAndOpen = useCallback(
    (playerId: string) => {
      const next = { ...reconciledWorkspace, anchorPlayerId: playerId };
      setWorkspace(next);
      if (organizationId !== null)
        saveRosterState(
          teamNavigationMemory,
          organizationId,
          next,
          scrollOffsetRef.current,
        );
      router.push(`/(tabs)/team/player/${playerId}` as Href);
    },
    [organizationId, reconciledWorkspace],
  );

  const toggleComparison = useCallback((playerId: string) => {
    setWorkspace((current) => toggleRosterComparison(current, playerId));
  }, []);

  const toggleComparisonMode = useCallback(() => {
    setComparisonMode((current) => !current);
  }, []);

  const clearComparison = useCallback(() => {
    setWorkspace((current) => ({ ...current, comparisonIds: [] }));
  }, []);

  const finishComparison = useCallback(() => {
    setWorkspace((current) => ({ ...current, comparisonIds: [] }));
    setComparisonMode(false);
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffsetRef.current = Math.max(0, event.nativeEvent.contentOffset.y);
    },
    [],
  );

  const setQuery = useCallback(
    (query: string) => setWorkspace((current) => ({ ...current, query })),
    [],
  );
  const setPosition = useCallback(
    (positionFilter: string) =>
      setWorkspace((current) => ({ ...current, positionFilter })),
    [],
  );
  const setStatus = useCallback(
    (statusFilter: RosterStatusFilter) =>
      setWorkspace((current) => ({ ...current, statusFilter })),
    [],
  );
  const setSort = useCallback(
    (sort: RosterSort) => setWorkspace((current) => ({ ...current, sort })),
    [],
  );

  const header = (
    <RosterHeader
      rosterCount={roster?.rows.length ?? 0}
      shownCount={rows.length}
      query={reconciledWorkspace.query}
      positions={positions}
      positionFilter={reconciledWorkspace.positionFilter}
      statusFilter={reconciledWorkspace.statusFilter}
      sort={reconciledWorkspace.sort}
      comparisonMode={comparisonMode}
      comparisonCount={reconciledWorkspace.comparisonIds.length}
      onQuery={setQuery}
      onPosition={setPosition}
      onStatus={setStatus}
      onSort={setSort}
      onToggleComparisonMode={toggleComparisonMode}
      onClearComparison={clearComparison}
    />
  );

  const renderRosterRow = useCallback(
    ({ item }: ListRenderItemInfo<PackageFRosterRow>) => (
      <RosterRow
        row={item}
        comparing={reconciledWorkspace.comparisonIds.includes(item.playerId)}
        comparisonMode={comparisonMode}
        onOpen={rememberAndOpen}
        onToggleCompare={toggleComparison}
      />
    ),
    [
      comparisonMode,
      reconciledWorkspace.comparisonIds,
      rememberAndOpen,
      toggleComparison,
    ],
  );

  const comparisonBoard =
    comparison === null ? null : (
      <FlatList
        data={comparisonFacts}
        keyExtractor={(item) => item.key}
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          paddingBottom: tokens.space.xxl,
        }}
        ListHeaderComponent={
          <View style={{ gap: tokens.space.sm }}>
            <View
              style={{
                paddingVertical: tokens.space.sm,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                gap: tokens.space.xs,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Txt variant="overline" tone="dim">
                  PLAYER COMPARISON
                </Txt>
                <View style={{ flexDirection: 'row', gap: tokens.space.md }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={clearComparison}
                  >
                    <Txt variant="caption" tone="accent">
                      Change players
                    </Txt>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={finishComparison}
                  >
                    <Txt variant="caption" tone="dim">
                      Done
                    </Txt>
                  </Pressable>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: tokens.space.sm }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="title" numberOfLines={2}>
                    {footballDisplayName(comparison.left.snapshot.name)}
                  </Txt>
                  <Txt variant="footnote" tone="dim">
                    {roleLabel(comparison.left.snapshot.primaryRole)}{' '}
                    {String.fromCodePoint(0xb7)} Age{' '}
                    {comparison.left.snapshot.ageYears}
                  </Txt>
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="title" numberOfLines={2}>
                    {footballDisplayName(comparison.right.snapshot.name)}
                  </Txt>
                  <Txt variant="footnote" tone="dim">
                    {roleLabel(comparison.right.snapshot.primaryRole)}{' '}
                    {String.fromCodePoint(0xb7)} Age{' '}
                    {comparison.right.snapshot.ageYears}
                  </Txt>
                </View>
              </View>
            </View>

            <Txt variant="overline" tone="dim">
              VISIBLE CLUB FACTS
            </Txt>
          </View>
        }
        renderItem={({ item }) => (
          <View
            style={{
              flexDirection: 'row',
              gap: tokens.space.sm,
              paddingVertical: tokens.space.xs,
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
            }}
          >
            <Txt variant="caption" tone="dim" style={{ width: 92 }}>
              {item.label}
            </Txt>
            <Txt variant="footnote" style={{ flex: 1 }}>
              {item.left}
            </Txt>
            <Txt variant="footnote" style={{ flex: 1 }}>
              {item.right}
            </Txt>
          </View>
        )}
      />
    );

  return (
    <ProductSurfaceProvider mode="personnel">
      <SafeAreaView
        style={{ flex: 1, backgroundColor: tokens.color.personnelBase }}
        edges={['top']}
      >
        {comparison === null ? (
          <FlatList
            ref={listRef}
            data={rows}
            keyExtractor={(item) => item.playerId}
            ListHeaderComponent={header}
            ListEmptyComponent={
              <StatusLine
                tone="neutral"
                label={
                  roster === null ? 'Roster unavailable.' : 'No players match.'
                }
              />
            }
            contentContainerStyle={{
              paddingHorizontal: tokens.space.md,
              paddingBottom: tokens.space.xxl,
              flexGrow: rows.length === 0 ? 1 : undefined,
            }}
            onContentSizeChange={() => {
              const offset = pendingRestoreOffset.current;
              if (offset === null) return;
              listRef.current?.scrollToOffset({ offset, animated: false });
              pendingRestoreOffset.current = null;
            }}
            onScroll={onScroll}
            onScrollEndDrag={persistScrollPosition}
            onMomentumScrollEnd={persistScrollPosition}
            scrollEventThrottle={120}
            renderItem={renderRosterRow}
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={9}
          />
        ) : (
          comparisonBoard
        )}
      </SafeAreaView>
    </ProductSurfaceProvider>
  );
}
