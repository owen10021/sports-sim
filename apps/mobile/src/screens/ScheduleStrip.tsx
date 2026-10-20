import { View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';
import type { TodayRow } from './todayModel';

export function ScheduleStrip({
  rows,
}: {
  readonly rows: readonly TodayRow[];
}) {
  const theme = useTeamTheme();
  if (rows.length === 0)
    return (
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderTopWidth: tokens.hairlineWidth,
          borderBottomWidth: tokens.hairlineWidth,
          borderTopColor: tokens.color.hairline,
          borderBottomColor: tokens.color.hairline,
        }}
      >
        <Txt variant="bodyStrong">Schedule not set</Txt>
        <Txt variant="footnote" tone="dim">
          No upcoming game is on the board yet.
        </Txt>
      </View>
    );

  return (
    <View
      style={{
        borderTopWidth: tokens.hairlineWidth,
        borderBottomWidth: tokens.hairlineWidth,
        borderTopColor: tokens.color.hairline,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      {rows.map((row, index) => (
        <View
          key={row.id}
          style={{
            minHeight: 60,
            flexDirection: 'row',
            alignItems: 'center',
            gap: tokens.space.sm,
            paddingVertical: tokens.space.xs,
            paddingHorizontal: tokens.space.sm,
            borderTopWidth: index === 0 ? 0 : tokens.hairlineWidth,
            borderTopColor: tokens.color.hairline,
            borderLeftWidth: index === 0 ? 3 : 0,
            borderLeftColor: theme.accent,
          }}
        >
          <View style={{ width: 58, gap: 1 }}>
            <Txt variant="caption" tone={index === 0 ? 'accent' : 'dim'}>
              {index === 0 ? 'Up next' : 'Later'}
            </Txt>
            {row.detail !== undefined && (
              <Txt variant="caption" tone="dim">
                {row.detail}
              </Txt>
            )}
          </View>
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {row.title}
          </Txt>
        </View>
      ))}
    </View>
  );
}
