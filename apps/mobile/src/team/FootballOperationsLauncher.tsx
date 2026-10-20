import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useProductSurface } from '../design/ProductSurfaceProvider';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';

const FOOTBALL_OPS = '/(tabs)/front-office' as Href;

/** One compact doorway from Team into the complete front-office hub. */
export function FootballOperationsLauncher() {
  const theme = useTeamTheme();
  const surface = useProductSurface();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open football operations"
      accessibilityHint="Trades, contracts, scouting, draft, staff and roster moves"
      onPress={() => router.push(FOOTBALL_OPS)}
      style={({ pressed }) => ({
        minHeight: tokens.touch.min,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.space.sm,
        borderTopWidth: tokens.hairlineWidth,
        borderBottomWidth: tokens.hairlineWidth,
        borderTopColor: surface.hairline,
        borderBottomColor: surface.hairline,
        opacity: pressed ? 0.68 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 1 }}>
        <Txt variant="bodyStrong">Football ops</Txt>
        <Txt variant="caption" tone="dim">
          Trades · contracts · scouting · draft · staff
        </Txt>
      </View>
      <Txt variant="bodyStrong" style={{ color: theme.accent }}>
        {String.fromCodePoint(0x203a)}
      </Txt>
    </Pressable>
  );
}
