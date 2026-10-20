import { View } from 'react-native';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export interface ClubMastheadFact {
  readonly label: string;
  readonly value: string;
}

export interface ClubMastheadProps {
  readonly clubName: string;
  readonly eyebrow?: string;
  readonly detail?: string;
  readonly facts?: readonly ClubMastheadFact[];
}

/** Compact football-operations identity header; never a giant marketing hero. */
export function ClubMasthead({
  clubName,
  eyebrow,
  detail,
  facts = [],
}: ClubMastheadProps) {
  const theme = useTeamTheme();
  return (
    <View
      accessibilityRole="header"
      style={{
        borderLeftWidth: tokens.rail,
        borderLeftColor: theme.accent,
        paddingLeft: tokens.space.sm,
        paddingBottom: tokens.space.md,
        gap: tokens.space.xxs,
      }}
    >
      {eyebrow !== undefined && (
        <Txt variant="overline" tone="dim">
          {eyebrow.toUpperCase()}
        </Txt>
      )}
      <Txt variant="headline">{clubName}</Txt>
      {detail !== undefined && (
        <Txt variant="footnote" tone="dim">
          {detail}
        </Txt>
      )}
      {facts.length > 0 && (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            columnGap: tokens.space.md,
            rowGap: tokens.space.xxs,
            paddingTop: tokens.space.xs,
          }}
        >
          {facts.map((fact) => (
            <Txt
              key={`${fact.label}:${fact.value}`}
              variant="caption"
              tone="dim"
            >
              {fact.label.toUpperCase()}{' '}
              <Txt variant="caption">{fact.value}</Txt>
            </Txt>
          ))}
        </View>
      )}
    </View>
  );
}
