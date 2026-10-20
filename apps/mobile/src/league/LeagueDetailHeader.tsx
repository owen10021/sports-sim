import { View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';

export interface LeagueDetailFact {
  readonly label: string;
  readonly value: string;
}

export function LeagueDetailHeader({
  title,
  detail,
  facts = [],
}: {
  readonly title: string;
  readonly detail?: string;
  readonly facts?: readonly LeagueDetailFact[];
}) {
  const theme = useTeamTheme();

  return (
    <View>
      <View
        style={{
          borderTopWidth: 4,
          borderTopColor: theme.accent,
          paddingTop: tokens.space.sm,
          paddingBottom: tokens.space.sm,
        }}
      >
        <Txt variant="overline" tone="dim">
          LEAGUE
        </Txt>
        <Txt variant="headline">{title}</Txt>
        {detail ? (
          <Txt variant="caption" tone="dim">
            {detail}
          </Txt>
        ) : null}
      </View>

      {facts.length > 0 ? (
        <View
          style={{
            flexDirection: 'row',
            borderTopWidth: tokens.hairlineWidth,
            borderBottomWidth: tokens.hairlineWidth,
            borderColor: tokens.color.hairline,
          }}
        >
          {facts.map((fact, index) => (
            <View
              key={fact.label}
              style={{
                flex: 1,
                minHeight: 58,
                justifyContent: 'center',
                paddingHorizontal: index === 0 ? 0 : tokens.space.sm,
                borderLeftWidth: index === 0 ? 0 : tokens.hairlineWidth,
                borderLeftColor: tokens.color.hairline,
              }}
            >
              <Txt variant="overline" tone="dim">
                {fact.label.toUpperCase()}
              </Txt>
              <Txt variant="bodyStrong">{fact.value}</Txt>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
