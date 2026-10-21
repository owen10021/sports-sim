import { memo } from 'react';
import { View } from 'react-native';
import type { ProductionClubIdentityV1 } from '@sport-sim/league-content';
import { Txt } from '../design/components/Txt';

export const ProductionClubMark = memo(function ProductionClubMark({
  identity,
  size = 44,
}: {
  readonly identity: ProductionClubIdentityV1;
  readonly size?: number;
}) {
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`${identity.displayName} club mark`}
      style={{
        width: size,
        height: size,
        borderRadius: Math.max(8, size * 0.22),
        backgroundColor: identity.palette.primary,
        borderWidth: Math.max(2, size * 0.06),
        borderColor: identity.palette.secondary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Txt variant="caption" style={{ color: identity.palette.neutral }}>
        {identity.abbreviation}
      </Txt>
    </View>
  );
});
