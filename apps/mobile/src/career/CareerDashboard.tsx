import { Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useProductSurface } from '../design/ProductSurfaceProvider';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';
import type { CareerAuthorityRow, CareerHistoryRow } from './careerModel';

export function CareerIdentityCard({
  gmName,
  clubName,
  roleTitle,
  simDate,
}: {
  readonly gmName: string | null;
  readonly clubName: string;
  readonly roleTitle: string;
  readonly simDate: string;
}) {
  const theme = useTeamTheme();
  const surface = useProductSurface();
  return (
    <View
      style={{
        borderLeftWidth: 4,
        borderLeftColor: theme.accent,
        borderTopWidth: tokens.hairlineWidth,
        borderBottomWidth: tokens.hairlineWidth,
        borderTopColor: surface.hairline,
        borderBottomColor: surface.hairline,
        paddingHorizontal: tokens.space.sm,
        paddingVertical: tokens.space.md,
        gap: tokens.space.xxs,
      }}
    >
      <Txt
        variant="overline"
        style={{ color: surface.section, letterSpacing: 0.2 }}
      >
        {clubName.toUpperCase()} · {roleTitle.toUpperCase()}
      </Txt>
      <Txt variant="headline">{gmName ?? roleTitle}</Txt>
      <Txt variant="footnote" tone="dim">
        {simDate}
      </Txt>
    </View>
  );
}

export function CareerAuthorityGrid({
  rows,
  onOpenOrganization,
}: {
  readonly rows: readonly CareerAuthorityRow[];
  readonly onOpenOrganization: () => void;
}) {
  const surface = useProductSurface();
  return (
    <View style={{ gap: tokens.space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Txt variant="overline" style={{ flex: 1, color: surface.section }}>
          YOUR AUTHORITY
        </Txt>
        <Pressable
          accessibilityRole="button"
          onPress={onOpenOrganization}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt variant="footnote" tone="accent">
            Organization ›
          </Txt>
        </Pressable>
      </View>
      {rows.length === 0 ? (
        <View
          style={{
            paddingVertical: tokens.space.sm,
            borderTopWidth: tokens.hairlineWidth,
            borderBottomWidth: tokens.hairlineWidth,
            borderTopColor: surface.hairline,
            borderBottomColor: surface.hairline,
          }}
        >
          <Txt variant="footnote" tone="dim">
            No decision rights are recorded for this role.
          </Txt>
        </View>
      ) : (
        <View>
          {rows.map((row, index) => (
            <View
              key={row.area}
              style={{
                minHeight: 58,
                paddingVertical: tokens.space.xs,
                borderTopWidth: index === 0 ? tokens.hairlineWidth : 0,
                borderBottomWidth: tokens.hairlineWidth,
                borderTopColor: surface.hairline,
                borderBottomColor: surface.hairline,
                gap: 2,
              }}
            >
              <Txt variant="caption" style={{ color: surface.section }}>
                {row.area}
              </Txt>
              <Txt variant="bodyStrong">{row.rights}</Txt>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function CareerHistoryPanel({
  rows,
  onOpenHistory,
}: {
  readonly rows: readonly CareerHistoryRow[];
  readonly onOpenHistory: () => void;
}) {
  const surface = useProductSurface();
  return (
    <View style={{ gap: tokens.space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Txt variant="overline" style={{ flex: 1, color: surface.section }}>
          CAREER LOG
        </Txt>
        <Pressable
          accessibilityRole="button"
          onPress={onOpenHistory}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt variant="footnote" tone="accent">
            League history ›
          </Txt>
        </Pressable>
      </View>
      {rows.length === 0 ? (
        <View
          style={{
            paddingVertical: tokens.space.sm,
            borderTopWidth: tokens.hairlineWidth,
            borderBottomWidth: tokens.hairlineWidth,
            borderTopColor: surface.hairline,
            borderBottomColor: surface.hairline,
            gap: 3,
          }}
        >
          <Txt variant="bodyStrong">First season underway</Txt>
          <Txt variant="footnote" tone="dim">
            Career history will build from real league events.
          </Txt>
        </View>
      ) : (
        <View>
          {rows.map((row, index) => (
            <Pressable
              key={row.season}
              accessibilityRole="button"
              onPress={onOpenHistory}
              style={({ pressed }) => ({
                minHeight: tokens.touch.min,
                paddingVertical: tokens.space.xs,
                flexDirection: 'row',
                gap: tokens.space.sm,
                alignItems: 'center',
                borderTopWidth: index === 0 ? tokens.hairlineWidth : 0,
                borderBottomWidth: tokens.hairlineWidth,
                borderTopColor: surface.hairline,
                borderBottomColor: surface.hairline,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Txt variant="bodyStrong" tone="accent" style={{ width: 48 }}>
                {row.season}
              </Txt>
              <Txt variant="footnote" tone="dim" style={{ flex: 1 }}>
                {row.detail}
              </Txt>
              <Txt tone="dim">›</Txt>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
