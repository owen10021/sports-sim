import { ActivityIndicator, Pressable, View } from 'react-native';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export interface StickyActionBarProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly unavailableReason?: string;
  readonly busy?: boolean;
  readonly context?: string;
}

/** Persistent league control with the next meaningful stop beside the action. */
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
  const compact = blocked || context !== undefined;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.space.sm,
        backgroundColor: tokens.color.raised,
        borderTopWidth: tokens.hairlineWidth,
        borderTopColor: tokens.color.hairline,
        paddingHorizontal: tokens.space.md,
        paddingVertical: tokens.space.xxs,
      }}
    >
      {compact && (
        <View style={{ flex: 1 }}>
          <Txt
            variant="caption"
            tone={blocked ? 'warning' : 'dim'}
            accessibilityLiveRegion="polite"
          >
            {blocked ? unavailableReason : context}
          </Txt>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={blocked ? unavailableReason : undefined}
        accessibilityState={{ disabled: inert, busy }}
        disabled={inert}
        onPress={onPress}
        style={({ pressed }) => ({
          flex: compact ? undefined : 1,
          minWidth: 116,
          minHeight: tokens.touch.min,
          paddingHorizontal: tokens.space.md,
          borderRadius: tokens.radius.sm,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: tokens.space.xs,
          backgroundColor: blocked ? tokens.color.base : theme.accent,
          borderWidth: blocked ? tokens.hairlineWidth : 0,
          borderColor: tokens.color.hairline,
          opacity: pressed ? 0.76 : 1,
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
