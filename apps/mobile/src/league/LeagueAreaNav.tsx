import { router, usePathname, type Href } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';

const AREAS = [
  { label: 'Overview', href: '/(tabs)/league' },
  { label: 'Standings', href: '/(tabs)/league/standings' },
  { label: 'Schedule', href: '/(tabs)/league/schedule' },
  { label: 'Scores', href: '/(tabs)/league/scores' },
  { label: 'Leaders', href: '/(tabs)/league/leaders' },
  { label: 'Teams', href: '/(tabs)/league/teams' },
  { label: 'People', href: '/(tabs)/league/people' },
  { label: 'Transactions', href: '/(tabs)/league/transactions' },
  { label: 'Records', href: '/(tabs)/league/records' },
  { label: 'History', href: '/(tabs)/league/history' },
] as const;

export type LeagueAreaLabel = (typeof AREAS)[number]['label'];

export function LeagueAreaNav({ active }: { active: LeagueAreaLabel }) {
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
