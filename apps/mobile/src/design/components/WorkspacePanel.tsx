import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { Txt } from './Txt';

/** Flat personnel-workspace section header with an accent rail, not a card. */
export function WorkspacePanel({
  title,
  detail,
  children,
  actionLabel,
  onAction,
}: {
  readonly title: string;
  readonly detail?: string;
  readonly children?: ReactNode;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}) {
  const theme = useTeamTheme();
  return (
    <View
      style={{
        marginTop: tokens.space.md,
        borderTopWidth: tokens.hairlineWidth,
        borderTopColor: tokens.color.hairline,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 42,
          borderLeftWidth: 3,
          borderLeftColor: theme.accent,
          paddingLeft: tokens.space.sm,
          paddingVertical: tokens.space.xs,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="overline" tone="dim">
            {title.toUpperCase()}
          </Txt>
          {detail ? (
            <Txt variant="footnote" tone="dim">
              {detail}
            </Txt>
          ) : null}
        </View>
        {actionLabel && onAction ? (
          <Pressable
            accessibilityRole="button"
            onPress={onAction}
            style={{
              minHeight: tokens.touch.min,
              justifyContent: 'center',
              paddingLeft: tokens.space.sm,
            }}
          >
            <Txt variant="footnote" tone="accent">
              {actionLabel}
            </Txt>
          </Pressable>
        ) : null}
      </View>
      {children === undefined ? null : (
        <View
          style={{
            paddingLeft: tokens.space.sm,
            paddingBottom: tokens.space.xs,
          }}
        >
          {children}
        </View>
      )}
    </View>
  );
}
