import { hashCanonical } from '@sport-sim/sim-core';

export type VisualIdentityProfileV1 = {
  readonly schemaVersion: 1;
  readonly personId: string;
  readonly seedVersion: string;
  readonly skinToneIndex: number;
  readonly faceFamily: number;
  readonly eyeFamily: number;
  readonly browFamily: number;
  readonly noseFamily: number;
  readonly mouthFamily: number;
  readonly chinFamily: number;
  readonly hairFamily: number;
  readonly hairColorIndex: number;
  readonly facialHairFamily: number;
  readonly poseFamily: number;
  readonly lightingFamily: number;
};

const sample = (hex: string, offset: number, count: number): number =>
  Number.parseInt(hex.slice(offset, offset + 4), 16) % count;

export const deriveVisualIdentity = (
  personId: string,
  seedVersion: string,
): VisualIdentityProfileV1 => {
  if (personId.trim().length === 0)
    throw new TypeError('personId must not be blank');
  if (seedVersion.trim().length === 0)
    throw new TypeError('seedVersion must not be blank');
  const digest = hashCanonical(['visual-identity', seedVersion, personId]);
  return {
    schemaVersion: 1,
    personId,
    seedVersion,
    skinToneIndex: sample(digest, 0, 10),
    faceFamily: sample(digest, 4, 12),
    eyeFamily: sample(digest, 8, 12),
    browFamily: sample(digest, 12, 10),
    noseFamily: sample(digest, 16, 12),
    mouthFamily: sample(digest, 20, 12),
    chinFamily: sample(digest, 24, 10),
    hairFamily: sample(digest, 28, 12),
    hairColorIndex: sample(digest, 32, 8),
    facialHairFamily: sample(digest, 36, 10),
    poseFamily: sample(digest, 40, 8),
    lightingFamily: sample(digest, 44, 8),
  };
};

export const visualIdentityFingerprint = (
  profile: VisualIdentityProfileV1,
): string => hashCanonical(profile);
