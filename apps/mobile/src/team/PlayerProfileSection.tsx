import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useProductSurface } from '../design/ProductSurfaceProvider';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';

/** Flat player dossier section with one team-color rail and no card chrome. */
export function PlayerProfileSection({
  title,
  detail,
  children,
}: {
  readonly title: string;
  readonly detail?: string;
  readonly children: ReactNode;
}) {
  const theme = useTeamTheme();
  const surface = useProductSurface();
  return (
    <View
      style={{
        borderTopWidth: tokens.hairlineWidth,
        borderTopColor: surface.hairline,
      }}
    >
      <View
        style={{
          minHeight: 42,
          justifyContent: 'center',
          borderLeftWidth: 3,
          borderLeftColor: theme.accent,
          paddingLeft: tokens.space.sm,
          paddingVertical: tokens.space.xs,
        }}
      >
        <Txt variant="bodyStrong">{title}</Txt>
        {detail === undefined ? null : (
          <Txt variant="caption" tone="dim">
            {detail}
          </Txt>
        )}
      </View>
      <View
        style={{
          paddingLeft: tokens.space.sm,
          paddingBottom: tokens.space.xs,
        }}
      >
        {children}
      </View>
    </View>
  );
}
