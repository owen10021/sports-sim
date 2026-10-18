import { ActivityIndicator, Pressable, View } from 'react-native';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export interface StickyActionBarProps {
  readonly label: string;
  readonly onPress: () => void;
  /** When set the action is unavailable and this plain-language reason is shown. */
  readonly unavailableReason?: string;
  readonly busy?: boolean;
  /** One short line of context shown above the button (the next stop, for Continue). */
  readonly context?: string;
}

/**
 * The single contextual primary action pinned above the tab bar. When a blocking decision
 * owns the next move the action stays visible but unavailable, with the reason in words.
 */
export function StickyActionBar({
  label,
  onPress,
  unavailableReason,
  busy = false,
  context,
}: StickyActionBarProps) {
  const theme = useTeamTheme();
  const blocked = unavailableReason !== undefined;
  const inert = blocked || busy;
  return (
    <View
      style={{
        backgroundColor: tokens.color.base,
        borderTopWidth: tokens.hairlineWidth,
        borderTopColor: tokens.color.hairline,
        paddingHorizontal: tokens.space.md,
        paddingTop: tokens.space.sm,
        paddingBottom: tokens.space.sm,
        gap: tokens.space.xs,
      }}
    >
      {(blocked || context !== undefined) && (
        <Txt
          variant="footnote"
          tone={blocked ? 'warning' : 'dim'}
          accessibilityLiveRegion="polite"
        >
          {blocked ? unavailableReason : context}
        </Txt>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={blocked ? unavailableReason : undefined}
        accessibilityState={{ disabled: inert, busy }}
        disabled={inert}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 52,
          borderRadius: tokens.radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: tokens.space.xs,
          backgroundColor: blocked ? tokens.color.raised : theme.accent,
          borderWidth: blocked ? tokens.hairlineWidth : 0,
          borderColor: tokens.color.hairline,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        {busy && <ActivityIndicator color={theme.onAccent} />}
        <Txt
          variant="bodyStrong"
          style={{ color: blocked ? tokens.color.textDim : theme.onAccent }}
        >
          {label}
        </Txt>
      </Pressable>
    </View>
  );
}
