import { Pressable, View } from 'react-native';
import { commandDecisionAccessibilityLabel } from '../../accessibility/semanticLabels';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { toneColor, type Tone } from '../tone';
import { StatusLine } from './StatusLine';
import { Txt } from './Txt';

export interface DecisionRowProps {
  readonly title: string;
  readonly detail?: string;
  /** Words for the state ("Due today"); required whenever the tone is not neutral. */
  readonly status?: string;
  readonly tone?: Tone;
  /** What pressing does ("Open game plan"); spoken as the hint. */
  readonly actionLabel?: string;
  readonly onPress?: () => void;
  readonly disabled?: boolean;
}

/**
 * The signature element: a row with a thin status rail on its left edge. Rows sit on the
 * page and are divided by hairlines; there is no card around them.
 */
export function DecisionRow({
  title,
  detail,
  status,
  tone = 'neutral',
  actionLabel,
  onPress,
  disabled = false,
}: DecisionRowProps) {
  const theme = useTeamTheme();
  const pressable = onPress !== undefined && !disabled;
  const spoken = commandDecisionAccessibilityLabel({
    title,
    detail,
    status,
    tone,
  });

  const body = (
    <View style={{ flexDirection: 'row', minHeight: tokens.touch.min }}>
      <View
        style={{
          width: tokens.rail,
          backgroundColor: toneColor(tone, theme),
          borderRadius: tokens.radius.sm,
          marginVertical: tokens.space.xs,
        }}
      />
      <View
        style={{
          flex: 1,
          paddingVertical: tokens.space.sm,
          paddingHorizontal: tokens.space.md,
          gap: tokens.space.xxs,
        }}
      >
        {status !== undefined && <StatusLine tone={tone} label={status} />}
        <Txt variant="bodyStrong">{title}</Txt>
        {detail !== undefined && (
          <Txt variant="footnote" tone="dim">
            {detail}
          </Txt>
        )}
      </View>
      {pressable && (
        <View
          style={{ justifyContent: 'center', paddingRight: tokens.space.xs }}
        >
          <Txt
            accessibilityElementsHidden
            importantForAccessibility="no"
            variant="title"
            tone="dim"
          >
            {'›'}
          </Txt>
        </View>
      )}
    </View>
  );

  return (
    <View
      style={{
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      {onPress === undefined ? (
        <View accessible accessibilityLabel={spoken}>
          {body}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={spoken}
          accessibilityHint={actionLabel}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onPress}
          style={({ pressed }) => ({
            opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
          })}
        >
          {body}
        </Pressable>
      )}
    </View>
  );
}
