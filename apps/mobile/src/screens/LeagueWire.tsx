import { View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { tokens } from '../design/tokens';
import type { TodayRow } from './todayModel';

export function LeagueWire({ rows }: { readonly rows: readonly TodayRow[] }) {
  return (
    <View
      style={{
        borderTopWidth: tokens.hairlineWidth,
        borderBottomWidth: tokens.hairlineWidth,
        borderTopColor: tokens.color.hairline,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      {rows.length === 0 ? (
        <View style={{ paddingVertical: tokens.space.sm }}>
          <Txt variant="bodyStrong">No finals yet</Txt>
          <Txt variant="footnote" tone="dim">
            Scores will appear here once games are played.
          </Txt>
        </View>
      ) : (
        rows.map((row, index) => (
          <View
            key={row.id}
            style={{
              paddingVertical: tokens.space.sm,
              gap: 2,
              borderTopWidth: index === 0 ? 0 : tokens.hairlineWidth,
              borderTopColor: tokens.color.hairline,
            }}
          >
            <Txt variant="bodyStrong">{row.title}</Txt>
            {row.detail !== undefined && (
              <Txt variant="caption" tone="dim">
                {row.detail}
              </Txt>
            )}
          </View>
        ))
      )}
    </View>
  );
}
