import { Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useTeamTheme } from '../design/theme';
import { toneColor } from '../design/tone';
import { tokens } from '../design/tokens';
import type { TodayRow } from './todayModel';

export function SituationCard({
  row,
  onPress,
  compact = false,
}: {
  readonly row: TodayRow;
  readonly onPress?: () => void;
  readonly compact?: boolean;
}) {
  const theme = useTeamTheme();

  const body = compact ? (
    <View
      style={{
        minHeight: tokens.touch.min,
        paddingVertical: tokens.space.xs,
        gap: 2,
      }}
    >
      <Txt variant="title">{row.title}</Txt>
      {row.detail !== undefined && (
        <Txt variant="footnote" tone="dim">
          {row.detail}
        </Txt>
      )}
      {onPress !== undefined && (
        <Txt variant="caption" tone="accent">
          Open ›
        </Txt>
      )}
    </View>
  ) : (
    <View
      style={{
        paddingVertical: tokens.space.sm,
        gap: tokens.space.xs,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: tokens.space.sm,
        }}
      >
        <Txt variant="overline" style={{ color: toneColor(row.tone, theme) }}>
          {row.status ?? 'Today'}
        </Txt>
        {onPress !== undefined && (
          <Txt variant="caption" tone="accent">
            Open ›
          </Txt>
        )}
      </View>
      <Txt variant="title">{row.title}</Txt>
      {row.detail !== undefined && (
        <Txt variant="footnote" tone="dim">
          {row.detail}
        </Txt>
      )}
    </View>
  );

  return onPress === undefined ? (
    body
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[row.status, row.title, row.detail]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}
    >
      {body}
    </Pressable>
  );
}
