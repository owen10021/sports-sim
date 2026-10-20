import { router, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';

type Action = {
  readonly label: string;
  readonly symbol: ComponentProps<typeof SymbolView>['name'];
  readonly href: string;
};

const PRIMARY_ACTIONS = [
  { label: 'Roster', symbol: 'person.3.fill', href: '/(tabs)/team' },
  {
    label: 'Scouting',
    symbol: 'binoculars.fill',
    href: '/(tabs)/front-office/scouting',
  },
] as const satisfies readonly Action[];

const SECONDARY_ACTIONS = [
  { label: 'Depth chart', symbol: 'list.number', href: '/(tabs)/team/depth' },
  {
    label: 'Contracts',
    symbol: 'doc.text.fill',
    href: '/(tabs)/front-office/contracts',
  },
  {
    label: 'Draft',
    symbol: 'rectangle.stack.fill',
    href: '/(tabs)/front-office/draft',
  },
  {
    label: 'Free agency',
    symbol: 'person.badge.plus',
    href: '/(tabs)/front-office/free-agency',
  },
  {
    label: 'Trade center',
    symbol: 'arrow.left.arrow.right',
    href: '/(tabs)/front-office/trade',
  },
  {
    label: 'Staff',
    symbol: 'person.2.fill',
    href: '/(tabs)/front-office/staff',
  },
] as const satisfies readonly Action[];

function PrimaryAction({
  action,
  detail,
  right,
}: {
  readonly action: Action;
  readonly detail: string;
  readonly right: boolean;
}) {
  const theme = useTeamTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      onPress={() => router.push(action.href as Href)}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 72,
        paddingHorizontal: tokens.space.sm,
        paddingVertical: tokens.space.xs,
        justifyContent: 'center',
        gap: 2,
        borderRightWidth: right ? 0 : tokens.hairlineWidth,
        borderRightColor: tokens.color.hairline,
        backgroundColor: pressed ? tokens.color.raised : tokens.color.base,
        opacity: pressed ? 0.76 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <SymbolView name={action.symbol} size={18} tintColor={theme.accent} />
        <Txt variant="title">{action.label}</Txt>
      </View>
      <Txt variant="caption" tone="dim">
        {detail}
      </Txt>
    </Pressable>
  );
}

function SecondaryAction({
  action,
  right,
  lastRow,
}: {
  readonly action: Action;
  readonly right: boolean;
  readonly lastRow: boolean;
}) {
  const theme = useTeamTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      onPress={() => router.push(action.href as Href)}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: tokens.touch.min,
        paddingHorizontal: tokens.space.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.space.xs,
        borderRightWidth: right ? 0 : tokens.hairlineWidth,
        borderRightColor: tokens.color.hairline,
        borderTopWidth: tokens.hairlineWidth,
        borderTopColor: tokens.color.hairline,
        borderBottomWidth: lastRow ? tokens.hairlineWidth : 0,
        borderBottomColor: tokens.color.hairline,
        backgroundColor: pressed ? tokens.color.raised : tokens.color.base,
        opacity: pressed ? 0.76 : 1,
      })}
    >
      <SymbolView name={action.symbol} size={15} tintColor={theme.accent} />
      <Txt variant="footnote" style={{ flex: 1 }}>
        {action.label}
      </Txt>
      <Txt variant="caption" tone="dim">
        ›
      </Txt>
    </Pressable>
  );
}

/** Two high-frequency GM tools lead; the rest stay one tap away without reading like Settings. */
export function FrontOfficeQuickActions({
  rosterCount,
}: {
  readonly rosterCount: number;
}) {
  const secondaryRows = [
    [SECONDARY_ACTIONS[0], SECONDARY_ACTIONS[1]],
    [SECONDARY_ACTIONS[2], SECONDARY_ACTIONS[3]],
    [SECONDARY_ACTIONS[4], SECONDARY_ACTIONS[5]],
  ] as const;

  return (
    <View
      style={{
        borderTopWidth: tokens.hairlineWidth,
        borderTopColor: tokens.color.hairline,
      }}
    >
      <View style={{ flexDirection: 'row' }}>
        <PrimaryAction
          action={PRIMARY_ACTIONS[0]}
          detail={`${rosterCount} players`}
          right={false}
        />
        <PrimaryAction
          action={PRIMARY_ACTIONS[1]}
          detail="Board & reports"
          right
        />
      </View>
      {secondaryRows.map((row, rowIndex) => (
        <View key={row[0].label} style={{ flexDirection: 'row' }}>
          <SecondaryAction
            action={row[0]}
            right={false}
            lastRow={rowIndex === secondaryRows.length - 1}
          />
          <SecondaryAction
            action={row[1]}
            right
            lastRow={rowIndex === secondaryRows.length - 1}
          />
        </View>
      ))}
    </View>
  );
}
