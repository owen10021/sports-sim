import { memo } from 'react';
import { View } from 'react-native';
import { portraitPresentation } from './portraitModel';

export type PersonPortraitProps = {
  readonly personId: string;
  readonly seedVersion: string;
  readonly affiliationKey: string | null;
  readonly size?: number;
};

const SKIN = [
  '#F3D7C4',
  '#EAC1A4',
  '#DDA67D',
  '#C88961',
  '#A86B49',
  '#895338',
  '#70422F',
  '#573225',
  '#40251C',
  '#2D1A14',
] as const;

/** Tiny renderer proof. Curated layered art can replace these primitives without changing callers. */
export const PersonPortrait = memo(function PersonPortrait({
  personId,
  seedVersion,
  affiliationKey,
  size = 44,
}: PersonPortraitProps) {
  const shown = portraitPresentation({ personId, seedVersion, affiliationKey });
  const skin = SKIN[shown.skinToneIndex] ?? SKIN[4];
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={shown.accessibilityLabel}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        backgroundColor: '#20262B',
        alignItems: 'center',
        justifyContent: 'flex-end',
      }}
    >
      <View
        style={{
          width: size * 0.62,
          height: size * 0.76,
          borderRadius: size * 0.31,
          backgroundColor: skin,
          borderTopWidth: Math.max(2, size * 0.08),
          borderTopColor: '#24201D',
        }}
      />
    </View>
  );
});
