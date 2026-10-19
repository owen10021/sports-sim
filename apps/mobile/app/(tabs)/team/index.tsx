import type { PackageFRosterRow } from '@sport-sim/sim-core';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { useProduct } from '../../../src/product/ProductProvider';
import {
  DEFAULT_ROSTER_STATE,
  filterRosterRows,
  reconcileRosterState,
  restoreRosterState,
  saveRosterState,
  teamNavigationMemory,
  toggleRosterComparison,
  type RosterSort,
  type RosterState,
  type RosterStatusFilter,
} from '../../../src/team/rosterController';
import {
  availabilityPresentation,
  humanizeTeamValue,
  rosterRowAccessibilityLabel,
} from '../../../src/team/playerPresenter';
import { TeamAreaNav } from '../../../src/team/TeamAreaNav';

const SORTS: readonly RosterSort[] = [
  'role',
  'name',
  'age',
  'status',
  'contract',
];
const STATUSES: readonly RosterStatusFilter[] = [
  'all',
  'active',
  'reserve',
  'practice_squad',
];

const label = (value: string) =>
  value === 'all'
    ? 'All'
    : value.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function FilterButton({
  text,
  selected,
  onPress,
}: {
  text: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: tokens.touch.min,
        minWidth: tokens.touch.min,
        paddingHorizontal: tokens.space.sm,
        justifyContent: 'center',
        borderBottomWidth: selected ? 2 : tokens.hairlineWidth,
        borderBottomColor: selected ? tokens.color.info : tokens.color.hairline,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Txt variant="footnote" tone={selected ? 'text' : 'dim'}>
        {text}
      </Txt>
    </Pressable>
  );
}

export default function TeamRosterRoute() {
  const product = useProduct();
  const roster = product.roster;
  const organizationId =
    product.preferences?.organizationId ?? roster?.meta.organizationId ?? null;
  const listRef = useRef<FlatList<PackageFRosterRow>>(null);
  const hydratedOrg = useRef<string | null>(null);
  const pendingRestoreOffset = useRef<number | null>(null);
  const [workspace, setWorkspace] = useState<RosterState>(DEFAULT_ROSTER_STATE);
  const [scrollOffset, setScrollOffset] = useState(0);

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
    setScrollOffset(restoredOffset);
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
      scrollOffset,
    );
  }, [organizationId, reconciledWorkspace, scrollOffset]);

  const positions = useMemo(
    () =>
      roster === null
        ? []
        : [...new Set(roster.rows.map((row) => row.primaryRole))].sort(),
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

  const rememberAndOpen = (playerId: string) => {
    const next = { ...reconciledWorkspace, anchorPlayerId: playerId };
    setWorkspace(next);
    if (organizationId !== null)
      saveRosterState(teamNavigationMemory, organizationId, next, scrollOffset);
    router.push(`/(tabs)/team/player/${playerId}` as Href);
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setScrollOffset(Math.max(0, event.nativeEvent.contentOffset.y));

  const header = (
    <View style={{ gap: tokens.space.md, paddingBottom: tokens.space.md }}>
      <View style={{ gap: tokens.space.xs }}>
        <Txt variant="display" accessibilityRole="header">
          Team
        </Txt>
        <Txt tone="dim">Roster decisions without hidden ratings.</Txt>
      </View>
      <TeamAreaNav active="Roster" />
      {roster === null ? (
        <StatusLine
          tone="neutral"
          label="Roster unavailable until career setup is ready."
        />
      ) : (
        <StatusLine
          tone="neutral"
          label={`${roster.rows.length} players on the current organization roster.`}
        />
      )}
      <TextInput
        accessibilityLabel="Search roster"
        placeholder="Search player or role"
        placeholderTextColor={tokens.color.textDim}
        value={reconciledWorkspace.query}
        onChangeText={(query) =>
          setWorkspace((current) => ({ ...current, query }))
        }
        style={{
          minHeight: tokens.touch.min,
          color: tokens.color.text,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          paddingVertical: tokens.space.sm,
          fontSize: 16,
        }}
      />
      <View style={{ gap: tokens.space.xxs }}>
        <Txt variant="caption" tone="dim">
          Position
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <FilterButton
            text="All"
            selected={reconciledWorkspace.positionFilter === 'all'}
            onPress={() =>
              setWorkspace((current) => ({ ...current, positionFilter: 'all' }))
            }
          />
          {positions.map((position) => (
            <FilterButton
              key={position}
              text={position}
              selected={reconciledWorkspace.positionFilter === position}
              onPress={() =>
                setWorkspace((current) => ({
                  ...current,
                  positionFilter: position,
                }))
              }
            />
          ))}
        </View>
      </View>
      <View style={{ gap: tokens.space.xxs }}>
        <Txt variant="caption" tone="dim">
          Status
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {STATUSES.map((status) => (
            <FilterButton
              key={status}
              text={label(status)}
              selected={reconciledWorkspace.statusFilter === status}
              onPress={() =>
                setWorkspace((current) => ({
                  ...current,
                  statusFilter: status,
                }))
              }
            />
          ))}
        </View>
      </View>
      <View style={{ gap: tokens.space.xxs }}>
        <Txt variant="caption" tone="dim">
          Sort
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {SORTS.map((sort) => (
            <FilterButton
              key={sort}
              text={label(sort)}
              selected={reconciledWorkspace.sort === sort}
              onPress={() => setWorkspace((current) => ({ ...current, sort }))}
            />
          ))}
        </View>
      </View>
      {comparison !== null && (
        <View style={{ gap: tokens.space.xs }}>
          <SectionHeader
            title="Compare"
            detail={`${comparison.left.snapshot.name} Â· ${comparison.right.snapshot.name}`}
          />
          {comparison.rows.map((row) => (
            <View
              key={row.key}
              accessible
              accessibilityLabel={`${label(row.key)}. ${comparison.left.snapshot.name}: ${humanizeTeamValue(row.left)}. ${comparison.right.snapshot.name}: ${humanizeTeamValue(row.right)}.`}
              style={{
                flexDirection: 'row',
                gap: tokens.space.sm,
                paddingVertical: tokens.space.xs,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
              }}
            >
              <Txt variant="caption" tone="dim" style={{ width: 82 }}>
                {label(row.key)}
              </Txt>
              <Txt style={{ flex: 1 }}>{humanizeTeamValue(row.left)}</Txt>
              <Txt style={{ flex: 1 }}>{humanizeTeamValue(row.right)}</Txt>
            </View>
          ))}
        </View>
      )}
      <SectionHeader title="Roster" detail={`${rows.length} shown`} />
    </View>
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: tokens.color.base }}
      edges={['top']}
    >
      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(item) => item.playerId}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <StatusLine
            tone="neutral"
            label={
              roster === null
                ? 'No roster loaded.'
                : 'No players match these filters.'
            }
          />
        }
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          paddingBottom: tokens.space.xxl,
          flexGrow: rows.length === 0 ? 1 : undefined,
        }}
        contentOffset={{ x: 0, y: scrollOffset }}
        onContentSizeChange={() => {
          const offset = pendingRestoreOffset.current;
          if (offset === null) return;
          listRef.current?.scrollToOffset({ offset, animated: false });
          pendingRestoreOffset.current = null;
        }}
        onScroll={onScroll}
        scrollEventThrottle={120}
        renderItem={({ item }) => {
          const availability = availabilityPresentation(item.availability);
          const comparing = reconciledWorkspace.comparisonIds.includes(
            item.playerId,
          );
          return (
            <View
              style={{
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                paddingVertical: tokens.space.sm,
                gap: tokens.space.xs,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={rosterRowAccessibilityLabel(item)}
                accessibilityHint="Opens the player profile"
                onPress={() => rememberAndOpen(item.playerId)}
                style={({ pressed }) => ({ opacity: pressed ? 0.68 : 1 })}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: tokens.space.sm,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyStrong">{item.name}</Txt>
                    <Txt variant="footnote" tone="dim">
                      {item.primaryRole} Â· age {item.ageYears} Â·{' '}
                      {label(item.rosterStatus)}
                    </Txt>
                  </View>
                  <StatusLine
                    tone={availability.tone}
                    label={availability.label}
                  />
                </View>
              </Pressable>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Txt
                  variant="caption"
                  tone={item.attention.length > 0 ? 'accent' : 'dim'}
                >
                  {item.staffViews.conflictingTopicCount > 0
                    ? `${item.staffViews.conflictingTopicCount} staff disagreement${item.staffViews.conflictingTopicCount === 1 ? '' : 's'}`
                    : `${item.staffViews.currentCount} current staff view${item.staffViews.currentCount === 1 ? '' : 's'}`}
                </Txt>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: comparing }}
                  accessibilityLabel={`${comparing ? 'Remove' : 'Add'} ${item.name} ${comparing ? 'from' : 'to'} comparison`}
                  onPress={() =>
                    setWorkspace((current) =>
                      toggleRosterComparison(current, item.playerId),
                    )
                  }
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                    paddingHorizontal: tokens.space.xs,
                  }}
                >
                  <Txt variant="footnote" tone={comparing ? 'accent' : 'dim'}>
                    {comparing ? 'Comparing' : 'Compare'}
                  </Txt>
                </Pressable>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}
