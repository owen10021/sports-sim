import {
  deriveVisualIdentity,
  visualIdentityFingerprint,
} from '@sport-sim/league-content';

export type PortraitPresentationInput = {
  readonly personId: string;
  readonly seedVersion: string;
  readonly affiliationKey: string | null;
  readonly unavailablePartIds?: readonly string[];
};

export type PortraitPresentation = {
  readonly identityFingerprint: string;
  readonly affiliationKey: string | null;
  readonly skinToneIndex: number;
  readonly eyeFamily: number;
  readonly browFamily: number;
  readonly noseFamily: number;
  readonly mouthFamily: number;
  readonly hairColorIndex: number;
  readonly facePartId: string;
  readonly hairPartId: string;
  readonly facialHairPartId: string;
  readonly accessibilityLabel: 'Player portrait';
};

export const portraitPresentation = (
  input: PortraitPresentationInput,
): PortraitPresentation => {
  const profile = deriveVisualIdentity(input.personId, input.seedVersion);
  const unavailable = new Set(input.unavailablePartIds ?? []);
  const facePartId = `face-${profile.faceFamily}`;
  const hairPartId = `hair-${profile.hairFamily}`;
  const facialHairPartId = `facial-hair-${profile.facialHairFamily}`;
  return {
    identityFingerprint: visualIdentityFingerprint(profile),
    affiliationKey: input.affiliationKey,
    skinToneIndex: profile.skinToneIndex,
    eyeFamily: profile.eyeFamily,
    browFamily: profile.browFamily,
    noseFamily: profile.noseFamily,
    mouthFamily: profile.mouthFamily,
    hairColorIndex: profile.hairColorIndex,
    facePartId: unavailable.has(facePartId) ? 'face-fallback' : facePartId,
    hairPartId: unavailable.has(hairPartId) ? 'hair-fallback' : hairPartId,
    facialHairPartId: unavailable.has(facialHairPartId)
      ? 'facial-hair-fallback'
      : facialHairPartId,
    accessibilityLabel: 'Player portrait',
  };
};
