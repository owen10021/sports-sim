import { router, usePathname, type Href } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';

const AREAS = [
  { label: 'Overview', href: '/(tabs)/front-office' },
  { label: 'Scouting', href: '/(tabs)/front-office/scouting' },
  { label: 'Draft', href: '/(tabs)/front-office/draft' },
  { label: 'Trade', href: '/(tabs)/front-office/trade' },
  { label: 'Contracts', href: '/(tabs)/front-office/contracts' },
  { label: 'Free Agency', href: '/(tabs)/front-office/free-agency' },
  { label: 'Staff', href: '/(tabs)/front-office/staff' },
  { label: 'Organization', href: '/(tabs)/front-office/organization' },
  { label: 'Roster Moves', href: '/(tabs)/front-office/roster-moves' },
] as const;

export type FrontOfficeAreaLabel = (typeof AREAS)[number]['label'];

export function FrontOfficeAreaNav({
  active,
}: {
  active: FrontOfficeAreaLabel;
}) {
  const theme = useTeamTheme();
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
                borderBottomColor: selected
                  ? theme.accent
                  : tokens.color.hairline,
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
