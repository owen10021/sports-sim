import { Pressable, View } from 'react-native';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export interface ChoiceRowProps {
  readonly title: string;
  readonly detail?: string;
  readonly selected: boolean;
  readonly onPress: () => void;
  /** A short word shown beside the title, such as "Recommended". */
  readonly badge?: string;
  readonly disabled?: boolean;
}

/**
 * One option in a pick-one list. Selection is shown by shape (a filled or empty marker) and
 * announced as a radio state, never by colour alone.
 */
export function ChoiceRow({
  title,
  detail,
  selected,
  onPress,
  badge,
  disabled = false,
}: ChoiceRowProps) {
  const theme = useTeamTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={badge ? `${title}, ${badge}` : title}
      accessibilityHint={detail}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: tokens.touch.min,
        flexDirection: 'row',
        gap: tokens.space.sm,
        paddingVertical: tokens.space.sm,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
        opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
      })}
    >
      <Txt
        accessibilityElementsHidden
        importantForAccessibility="no"
        variant="title"
        style={{ color: selected ? theme.accent : tokens.color.textDim }}
      >
        {selected ? '●' : '○'}
      </Txt>
      <View style={{ flex: 1, gap: tokens.space.xxs }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            gap: tokens.space.xs,
          }}
        >
          <Txt variant="bodyStrong">{title}</Txt>
          {badge !== undefined && (
            <Txt variant="footnote" tone="accent">
              {badge}
            </Txt>
          )}
        </View>
        {detail !== undefined && (
          <Txt variant="footnote" tone="dim">
            {detail}
          </Txt>
        )}
      </View>
    </Pressable>
  );
}
