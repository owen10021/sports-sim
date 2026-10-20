import { View } from 'react-native';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export interface FranchiseHeroFact {
  readonly label: string;
  readonly value: string;
}

export interface FranchiseHeroProps {
  readonly clubName: string;
  readonly detail?: string;
  readonly facts?: readonly FranchiseHeroFact[];
  readonly compact?: boolean;
}

/** Broadcast front-office masthead: identity and club facts, not a dashboard card. */
export function FranchiseHero({
  clubName,
  detail,
  facts = [],
  compact = false,
}: FranchiseHeroProps) {
  const separator = ' | ';
  const factLine = facts
    .map((fact) => `${fact.value} ${fact.label.toUpperCase()}`)
    .join(separator);

  return (
    <View
      accessibilityRole="header"
      style={{
        gap: compact ? tokens.space.xxs : tokens.space.xs,
        paddingBottom: tokens.space.sm,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      {detail !== undefined && (
        <Txt variant="caption" tone="dim" style={{ letterSpacing: 0.45 }}>
          {detail.toUpperCase()}
        </Txt>
      )}
      <Txt
        variant="headline"
        style={{ fontSize: compact ? 28 : 30, lineHeight: compact ? 32 : 34 }}
      >
        {clubName.toUpperCase()}
      </Txt>
      {factLine.length > 0 && (
        <Txt variant="bodyStrong" tone="accent">
          {factLine}
        </Txt>
      )}
    </View>
  );
}
