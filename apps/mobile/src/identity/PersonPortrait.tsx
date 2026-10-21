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
const HAIR = [
  '#171513',
  '#2A211B',
  '#4A3324',
  '#6B4A31',
  '#8B633D',
  '#B28A5A',
  '#D2B27B',
  '#5B4438',
] as const;

/** Deterministic layered portrait proof. All visible traits come only from stable visual DNA. */
export const PersonPortrait = memo(function PersonPortrait({
  personId,
  seedVersion,
  affiliationKey,
  size = 44,
}: PersonPortraitProps) {
  const shown = portraitPresentation({ personId, seedVersion, affiliationKey });
  const skin = SKIN[shown.skinToneIndex] ?? SKIN[4];
  const hair = HAIR[shown.hairColorIndex] ?? HAIR[1];
  const faceWide =
    shown.facePartId.endsWith('-0') ||
    shown.facePartId.endsWith('-3') ||
    shown.facePartId.endsWith('-7');
  const faceWidth = size * (faceWide ? 0.68 : 0.6);
  const eyeWidth = size * (0.055 + (shown.eyeFamily % 3) * 0.012);
  const eyeTop = size * (0.34 + (shown.browFamily % 3) * 0.012);
  const noseWidth = size * (0.04 + (shown.noseFamily % 4) * 0.008);
  const mouthWidth = size * (0.14 + (shown.mouthFamily % 4) * 0.018);
  const hairHeight =
    size *
    (0.14 + (Number(shown.hairPartId.split('-').at(-1) ?? 0) % 4) * 0.025);
  const hasFacialHair =
    !shown.facialHairPartId.endsWith('-0') &&
    !shown.facialHairPartId.endsWith('-1');
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={shown.accessibilityLabel}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        backgroundColor: '#D7DDE1',
        alignItems: 'center',
        justifyContent: 'flex-end',
      }}
    >
      <View
        style={{
          position: 'absolute',
          bottom: -size * 0.08,
          width: size * 0.78,
          height: size * 0.3,
          borderRadius: size * 0.18,
          backgroundColor: '#313A42',
        }}
      />
      <View
        style={{
          width: faceWidth,
          height: size * 0.76,
          borderRadius: faceWidth * 0.46,
          backgroundColor: skin,
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: faceWidth,
            height: hairHeight,
            borderTopLeftRadius: faceWidth / 2,
            borderTopRightRadius: faceWidth / 2,
            backgroundColor: hair,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: eyeTop,
            left: faceWidth * 0.2,
            width: eyeWidth,
            height: Math.max(1, size * 0.025),
            borderRadius: size * 0.02,
            backgroundColor: '#29231F',
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: eyeTop,
            right: faceWidth * 0.2,
            width: eyeWidth,
            height: Math.max(1, size * 0.025),
            borderRadius: size * 0.02,
            backgroundColor: '#29231F',
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: size * 0.44,
            width: noseWidth,
            height: size * 0.1,
            borderRadius: size * 0.02,
            backgroundColor: 'rgba(74,45,32,0.28)',
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: size * 0.59,
            width: mouthWidth,
            height: Math.max(1, size * 0.018),
            borderRadius: size * 0.02,
            backgroundColor: 'rgba(92,47,43,0.72)',
          }}
        />
        {hasFacialHair ? (
          <View
            style={{
              position: 'absolute',
              top: size * 0.62,
              width: faceWidth * 0.52,
              height: size * 0.13,
              borderBottomLeftRadius: size * 0.13,
              borderBottomRightRadius: size * 0.13,
              backgroundColor: hair,
              opacity: 0.78,
            }}
          />
        ) : null}
      </View>
    </View>
  );
});
