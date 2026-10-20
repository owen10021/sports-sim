import { router, usePathname, type Href } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useProductSurface } from '../design/ProductSurfaceProvider';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';

const AREAS = [
  { label: 'Roster', href: '/(tabs)/team' },
  { label: 'Depth & Roles', href: '/(tabs)/team/depth' },
  { label: 'Health', href: '/(tabs)/team/health' },
  { label: 'Development', href: '/(tabs)/team/development' },
] as const;

export type TeamAreaLabel = (typeof AREAS)[number]['label'];

export function TeamAreaNav({ active }: { active: TeamAreaLabel }) {
  const theme = useTeamTheme();
  const surface = useProductSurface();
  const pathname = usePathname();
  return (
    <View
      accessibilityRole="tablist"
      style={{ marginHorizontal: -tokens.space.md }}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          gap: tokens.space.xs,
        }}
      >
        {AREAS.map((area) => {
          const selected = area.label === active;
          return (
            <Pressable
              key={area.label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={area.label}
              onPress={() => {
                if (!selected || pathname !== area.href)
                  router.replace(area.href as Href);
              }}
              style={({ pressed }) => ({
                minHeight: tokens.touch.min,
                justifyContent: 'center',
                paddingHorizontal: tokens.space.sm,
                borderBottomWidth: selected ? 2 : tokens.hairlineWidth,
                borderBottomColor: selected ? theme.accent : surface.hairline,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Txt
                variant="footnote"
                tone={selected ? 'accent' : 'dim'}
                style={{ fontWeight: selected ? '700' : '600' }}
              >
                {area.label}
              </Txt>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
