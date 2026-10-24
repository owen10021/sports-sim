import type { ProductionClubIdentityV1 } from '@sport-sim/league-content';
import { View } from 'react-native';
import { tokens } from '../tokens';
import { ProductionClubMark } from '../../identity/ProductionClubMark';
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
  readonly identity?: ProductionClubIdentityV1;
}

/** Broadcast front-office masthead: identity and club facts, not a dashboard card. */
export function FranchiseHero({
  clubName,
  detail,
  facts = [],
  compact = false,
  identity,
}: FranchiseHeroProps) {
  const separator = ' | ';
  const factLine = facts
    .map((fact) => `${fact.value} ${fact.label.toUpperCase()}`)
    .join(separator);

  return (
    <View
      testID="franchise-hero"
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
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.space.sm,
        }}
      >
        {identity !== undefined && (
          <ProductionClubMark identity={identity} size={compact ? 42 : 48} />
        )}
        <Txt
          variant="headline"
          style={{
            fontSize: compact ? 28 : 30,
            lineHeight: compact ? 32 : 34,
            flex: 1,
          }}
        >
          {clubName.toUpperCase()}
        </Txt>
      </View>
      {factLine.length > 0 && (
        <Txt variant="bodyStrong" tone="accent">
          {factLine}
        </Txt>
      )}
    </View>
  );
}
