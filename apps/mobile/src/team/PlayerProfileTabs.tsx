import { Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useProductSurface } from '../design/ProductSurfaceProvider';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';

export type PlayerProfileTab = 'overview' | 'contract' | 'reports' | 'history';

const TABS: readonly {
  readonly id: PlayerProfileTab;
  readonly label: string;
}[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'contract', label: 'Contract' },
  { id: 'reports', label: 'Reports' },
  { id: 'history', label: 'History' },
];

export function PlayerProfileTabs({
  active,
  onChange,
}: {
  readonly active: PlayerProfileTab;
  readonly onChange: (tab: PlayerProfileTab) => void;
}) {
  const theme = useTeamTheme();
  const surface = useProductSurface();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: surface.hairline,
      }}
    >
      {TABS.map((tab) => {
        const selected = active === tab.id;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={tab.label}
            onPress={() => onChange(tab.id)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: tokens.touch.min,
              alignItems: 'center',
              justifyContent: 'center',
              borderBottomWidth: selected ? 3 : 0,
              borderBottomColor: theme.accent,
              opacity: pressed ? 0.72 : 1,
            })}
          >
            <Txt variant="caption" tone={selected ? 'accent' : 'dim'}>
              {tab.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
