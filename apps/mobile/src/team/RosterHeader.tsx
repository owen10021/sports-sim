import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { FilterChip } from '../design/components/FilterChip';
import { Txt } from '../design/components/Txt';
import { roleLabel, rosterStatusLabel } from '../design/footballLanguage';
import { useProductSurface } from '../design/ProductSurfaceProvider';
import { tokens } from '../design/tokens';
import { FootballOperationsLauncher } from './FootballOperationsLauncher';
import type { RosterSort, RosterStatusFilter } from './rosterController';
import { TeamShellHeader } from './TeamShellHeader';

const SORT_LABEL: Readonly<Record<RosterSort, string>> = {
  role: 'Position',
  name: 'Name',
  age: 'Age',
  status: 'Status',
  contract: 'Contract',
};

const STATUS_LABEL: Readonly<
  Record<Exclude<RosterStatusFilter, 'all'>, string>
> = {
  active: rosterStatusLabel('active'),
  reserve: rosterStatusLabel('reserve'),
  practice_squad: rosterStatusLabel('practice_squad'),
};

export interface RosterHeaderProps {
  readonly rosterCount: number;
  readonly shownCount: number;
  readonly query: string;
  readonly positions: readonly string[];
  readonly positionFilter: string;
  readonly statusFilter: RosterStatusFilter;
  readonly sort: RosterSort;
  readonly comparisonMode: boolean;
  readonly comparisonCount: number;
  readonly onQuery: (query: string) => void;
  readonly onPosition: (position: string) => void;
  readonly onStatus: (status: RosterStatusFilter) => void;
  readonly onSort: (sort: RosterSort) => void;
  readonly onToggleComparisonMode: () => void;
  readonly onClearComparison: () => void;
}

function ChipRail({ children }: { readonly children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: tokens.space.xxs, alignItems: 'center' }}
    >
      {children}
    </ScrollView>
  );
}

/** Personnel-only roster header: club context, controls, then the player board. */
export function RosterHeader({
  rosterCount,
  shownCount,
  query,
  positions,
  positionFilter,
  statusFilter,
  sort,
  comparisonMode,
  comparisonCount,
  onQuery,
  onPosition,
  onStatus,
  onSort,
  onToggleComparisonMode,
  onClearComparison,
}: RosterHeaderProps) {
  const surface = useProductSurface();
  const [sortExpanded, setSortExpanded] = useState(false);
  return (
    <View style={{ gap: tokens.space.xs, paddingBottom: tokens.space.xxs }}>
      <TeamShellHeader
        active="Roster"
        detail={`${shownCount} of ${rosterCount} players`}
      />
      <FootballOperationsLauncher />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'stretch',
          gap: tokens.space.xs,
        }}
      >
        <TextInput
          accessibilityLabel="Search roster"
          placeholder="Search players"
          placeholderTextColor={surface.textDim}
          value={query}
          onChangeText={onQuery}
          autoCorrect={false}
          style={{
            flex: 1,
            minHeight: tokens.touch.min,
            color: surface.text,
            borderBottomWidth: tokens.hairlineWidth,
            borderBottomColor: surface.hairline,
            paddingHorizontal: tokens.space.xs,
            paddingVertical: tokens.space.xxs,
            fontSize: 15,
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: comparisonMode }}
          accessibilityLabel="Compare players"
          onPress={onToggleComparisonMode}
          style={({ pressed }) => ({
            minWidth: 94,
            minHeight: tokens.touch.min,
            justifyContent: 'center',
            alignItems: 'center',
            borderBottomWidth: comparisonMode ? 2 : tokens.hairlineWidth,
            borderBottomColor: comparisonMode
              ? tokens.color.warning
              : surface.hairline,
            opacity: pressed ? 0.68 : 1,
          })}
        >
          <Txt variant="footnote" tone={comparisonMode ? 'accent' : 'dim'}>
            {comparisonCount > 0 ? `Compare ${comparisonCount}/2` : 'Compare'}
          </Txt>
        </Pressable>
      </View>

      <ChipRail>
        <FilterChip
          label="All"
          selected={positionFilter === 'all' && statusFilter === 'all'}
          onPress={() => {
            onPosition('all');
            onStatus('all');
          }}
        />
        {positions.map((position) => (
          <FilterChip
            key={position}
            label={roleLabel(position)}
            selected={positionFilter === position}
            onPress={() =>
              onPosition(positionFilter === position ? 'all' : position)
            }
          />
        ))}
        {(['active', 'reserve', 'practice_squad'] as const).map((status) => (
          <FilterChip
            key={status}
            label={STATUS_LABEL[status]}
            selected={statusFilter === status}
            onPress={() => onStatus(statusFilter === status ? 'all' : status)}
          />
        ))}
      </ChipRail>

      <View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: 34,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sort: ${SORT_LABEL[sort]}`}
            accessibilityState={{ expanded: sortExpanded }}
            onPress={() => setSortExpanded((current) => !current)}
            style={({ pressed }) => ({
              minHeight: 34,
              justifyContent: 'center',
              opacity: pressed ? 0.68 : 1,
            })}
          >
            <Txt variant="caption" tone="dim">
              Sort: <Txt variant="caption">{SORT_LABEL[sort]}</Txt> ▾
            </Txt>
          </Pressable>
          {comparisonCount > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear player comparison"
              onPress={onClearComparison}
              style={{ minHeight: 34, justifyContent: 'center' }}
            >
              <Txt variant="caption" tone="dim">
                Clear compare
              </Txt>
            </Pressable>
          )}
        </View>
        {sortExpanded && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ alignItems: 'center' }}
          >
            {(['role', 'name', 'age', 'status', 'contract'] as const).map(
              (option) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected: sort === option }}
                  onPress={() => {
                    onSort(option);
                    setSortExpanded(false);
                  }}
                  style={{
                    minHeight: tokens.touch.min,
                    justifyContent: 'center',
                    paddingHorizontal: tokens.space.sm,
                  }}
                >
                  <Txt
                    variant="footnote"
                    tone={sort === option ? 'accent' : 'dim'}
                  >
                    {SORT_LABEL[option]}
                  </Txt>
                </Pressable>
              ),
            )}
          </ScrollView>
        )}
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingTop: tokens.space.xxs,
          paddingBottom: tokens.space.xxs,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: surface.hairline,
        }}
      >
        <Txt variant="overline" tone="dim" style={{ width: 42 }}>
          POS
        </Txt>
        <Txt variant="overline" tone="dim" style={{ flex: 1 }}>
          PLAYER
        </Txt>
        <Txt
          variant="overline"
          tone="dim"
          style={{ width: 42, textAlign: 'center' }}
        >
          AGE
        </Txt>
        {comparisonMode && (
          <Txt
            variant="overline"
            tone="dim"
            style={{ width: 62, textAlign: 'right' }}
          >
            {comparisonMode ? 'PICK' : ''}
          </Txt>
        )}
      </View>
    </View>
  );
}
