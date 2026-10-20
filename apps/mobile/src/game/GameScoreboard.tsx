import { View } from 'react-native';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';
import { Txt } from '../design/components/Txt';

export function GameScoreboard({
  awayName,
  homeName,
  awayScore,
  homeScore,
  status,
  detail,
}: {
  readonly awayName: string;
  readonly homeName: string;
  readonly awayScore?: number | null;
  readonly homeScore?: number | null;
  readonly status: string;
  readonly detail?: string;
}) {
  const theme = useTeamTheme();
  const scored =
    awayScore !== null &&
    awayScore !== undefined &&
    homeScore !== null &&
    homeScore !== undefined;
  return (
    <View
      style={{
        marginTop: tokens.space.sm,
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: tokens.hairlineWidth,
        borderColor: tokens.color.hairline,
        backgroundColor: tokens.color.raised,
      }}
    >
      <View style={{ height: 5, backgroundColor: theme.accent }} />
      <View style={{ padding: tokens.space.md, gap: tokens.space.sm }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Txt variant="overline" tone="accent">
            {status.toUpperCase()}
          </Txt>
          {detail ? (
            <Txt variant="caption" tone="dim">
              {detail}
            </Txt>
          ) : null}
        </View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: tokens.space.sm,
          }}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="bodyStrong" numberOfLines={2}>
              {awayName}
            </Txt>
            {scored ? <Txt variant="display">{awayScore}</Txt> : null}
          </View>
          <Txt variant="overline" tone="dim">
            {scored ? 'FINAL / LIVE' : 'AT'}
          </Txt>
          <View style={{ flex: 1, gap: 4, alignItems: 'flex-end' }}>
            <Txt
              variant="bodyStrong"
              numberOfLines={2}
              style={{ textAlign: 'right' }}
            >
              {homeName}
            </Txt>
            {scored ? <Txt variant="display">{homeScore}</Txt> : null}
          </View>
        </View>
      </View>
    </View>
  );
}
