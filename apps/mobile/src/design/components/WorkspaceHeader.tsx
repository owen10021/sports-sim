import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { Txt, type TextTone } from './Txt';

export interface WorkspaceFact {
  readonly label: string;
  readonly value: string;
  readonly tone?: TextTone;
}

/** Flat football-operations header: title rail + compact fact band. */
export function WorkspaceHeader({
  area,
  title,
  detail,
  facts = [],
  trailing,
}: {
  readonly area: string;
  readonly title: string;
  readonly detail?: string;
  readonly facts?: readonly WorkspaceFact[];
  readonly trailing?: ReactNode;
}) {
  const theme = useTeamTheme();
  return (
    <View style={{ marginTop: tokens.space.sm }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: tokens.space.sm,
          borderLeftWidth: 4,
          borderLeftColor: theme.accent,
          paddingLeft: tokens.space.sm,
          paddingVertical: tokens.space.xxs,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="overline" tone="dim">
            WORKSPACE · {area.toUpperCase()}
          </Txt>
          <Txt variant="headline" accessibilityRole="header">
            {title}
          </Txt>
          {detail ? (
            <Txt variant="footnote" tone="dim">
              {detail}
            </Txt>
          ) : null}
        </View>
        {trailing}
      </View>

      {facts.length > 0 && (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            marginTop: tokens.space.sm,
            borderTopWidth: tokens.hairlineWidth,
            borderBottomWidth: tokens.hairlineWidth,
            borderColor: tokens.color.hairline,
          }}
        >
          {facts.map((fact, index) => (
            <View
              key={`${fact.label}:${fact.value}`}
              style={{
                minWidth: 88,
                flexGrow: 1,
                flexBasis: 88,
                paddingVertical: tokens.space.xs,
                paddingHorizontal: index === 0 ? 0 : tokens.space.sm,
                borderLeftWidth: index === 0 ? 0 : tokens.hairlineWidth,
                borderLeftColor: tokens.color.hairline,
              }}
            >
              <Txt variant="overline" tone="dim">
                {fact.label.toUpperCase()}
              </Txt>
              <Txt variant="bodyStrong" tone={fact.tone}>
                {fact.value}
              </Txt>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
