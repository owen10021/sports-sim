import { router, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';

const PRIMARY_AREAS = [
  { label: 'Overview', href: '/(tabs)/league' },
  { label: 'Standings', href: '/(tabs)/league/standings' },
  { label: 'Schedule', href: '/(tabs)/league/schedule' },
  { label: 'Scores', href: '/(tabs)/league/scores' },
  { label: 'Teams', href: '/(tabs)/league/teams' },
] as const;

const SECONDARY_AREAS = [
  { label: 'Leaders', href: '/(tabs)/league/leaders' },
  { label: 'People', href: '/(tabs)/league/people' },
  { label: 'Transactions', href: '/(tabs)/league/transactions' },
  { label: 'Records', href: '/(tabs)/league/records' },
  { label: 'History', href: '/(tabs)/league/history' },
] as const;

const MORE_AREA = { label: 'More' } as const;

export type LeagueAreaLabel =
  | (typeof PRIMARY_AREAS)[number]['label']
  | (typeof SECONDARY_AREAS)[number]['label'];

type RouteArea =
  (typeof PRIMARY_AREAS)[number] | (typeof SECONDARY_AREAS)[number];

export function LeagueAreaNav({ active }: { active: LeagueAreaLabel }) {
  const theme = useTeamTheme();
  const pathname = usePathname();
  const secondaryActive = SECONDARY_AREAS.some((area) => area.label === active);
  const [showMore, setShowMore] = useState(secondaryActive);

  const go = (area: RouteArea) => {
    if (area.label !== active || pathname !== area.href)
      router.replace(area.href as Href);
  };

  const tabStyle = (selected: boolean, pressed: boolean) => ({
    minHeight: tokens.touch.min,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    flex: 1,
    borderBottomWidth: selected ? 2 : tokens.hairlineWidth,
    borderBottomColor: selected ? theme.accent : tokens.color.hairline,
    opacity: pressed ? 0.7 : 1,
  });

  return (
    <View accessibilityRole="tablist" style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {PRIMARY_AREAS.map((area) => {
          const selected = area.label === active;
          return (
            <Pressable
              key={area.label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={area.label}
              onPress={() => go(area)}
              style={({ pressed }) => tabStyle(selected, pressed)}
            >
              <Txt
                variant="caption"
                tone={selected ? 'accent' : 'dim'}
                style={{
                  fontWeight: selected ? '700' : '600',
                  textAlign: 'center',
                }}
              >
                {area.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="More League sections"
        onPress={() => setShowMore((value) => !value)}
        style={({ pressed }) => ({
          minHeight: 26,
          alignSelf: 'flex-end',
          justifyContent: 'center',
          paddingHorizontal: tokens.space.xs,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Txt variant="caption" tone={secondaryActive ? 'accent' : 'dim'}>
          {MORE_AREA.label} {showMore ? '▲' : '▼'}
        </Txt>
      </Pressable>

      {showMore ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          {SECONDARY_AREAS.map((area) => {
            const selected = area.label === active;
            return (
              <Pressable
                key={area.label}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={area.label}
                onPress={() => go(area)}
                style={({ pressed }) => ({
                  minHeight: 32,
                  minWidth: '31%',
                  flexGrow: 1,
                  justifyContent: 'center',
                  alignItems: 'center',
                  borderBottomWidth: selected ? 2 : tokens.hairlineWidth,
                  borderBottomColor: selected
                    ? theme.accent
                    : tokens.color.hairline,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Txt
                  variant="caption"
                  tone={selected ? 'accent' : 'dim'}
                  style={{ fontWeight: selected ? '700' : '600' }}
                >
                  {area.label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
