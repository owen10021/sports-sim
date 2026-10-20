import { Pressable, View } from 'react-native';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export interface FootballSectionProps {
  readonly title: string;
  readonly detail?: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

/** Quiet divider for football workspaces: label first, chrome second. */
export function FootballSection({
  title,
  detail,
  actionLabel,
  onAction,
}: FootballSectionProps) {
  return (
    <View
      accessibilityRole="header"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: tokens.space.sm,
        paddingTop: tokens.space.lg,
        paddingBottom: tokens.space.xs,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      <View style={{ flex: 1, gap: tokens.space.xxs }}>
        <Txt variant="overline" tone="dim">
          {title.toUpperCase()}
        </Txt>
        {detail !== undefined && (
          <Txt variant="footnote" tone="dim">
            {detail}
          </Txt>
        )}
      </View>
      {actionLabel !== undefined && onAction !== undefined && (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => ({
            minHeight: tokens.touch.min,
            justifyContent: 'center',
            paddingHorizontal: tokens.space.xs,
            opacity: pressed ? 0.68 : 1,
          })}
        >
          <Txt variant="footnote" tone="accent">
            {actionLabel}
          </Txt>
        </Pressable>
      )}
    </View>
  );
}
