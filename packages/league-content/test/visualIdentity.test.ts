import { describe, expect, it } from 'vitest';
import { deriveVisualIdentity, visualIdentityFingerprint } from '../src/index';

describe('persistent visual DNA', () => {
  it('is deterministic for the same stable person id and seed version', () => {
    const first = deriveVisualIdentity('person-0123456789ab', 'visual-dna-v1');
    const second = deriveVisualIdentity('person-0123456789ab', 'visual-dna-v1');
    expect(second).toEqual(first);
    expect(visualIdentityFingerprint(second)).toBe(
      visualIdentityFingerprint(first),
    );
  });

  it('changes identity when the person changes and has enough combinatorial depth to avoid repeated-face syndrome', () => {
    const profiles = Array.from({ length: 512 }, (_, index) =>
      deriveVisualIdentity(
        `person-${index.toString(16).padStart(12, '0')}`,
        'visual-dna-v1',
      ),
    );
    const fingerprints = profiles.map(visualIdentityFingerprint);
    expect(new Set(fingerprints).size).toBe(profiles.length);
    expect(
      new Set(profiles.map((p) => p.faceFamily)).size,
    ).toBeGreaterThanOrEqual(6);
    expect(
      new Set(profiles.map((p) => p.hairFamily)).size,
    ).toBeGreaterThanOrEqual(8);
  });

  it('versions the derivation explicitly instead of silently changing an existing career identity', () => {
    const v1 = deriveVisualIdentity('person-0123456789ab', 'visual-dna-v1');
    const v2 = deriveVisualIdentity('person-0123456789ab', 'visual-dna-v2');
    expect(v1.seedVersion).toBe('visual-dna-v1');
    expect(v2.seedVersion).toBe('visual-dna-v2');
    expect(visualIdentityFingerprint(v2)).not.toBe(
      visualIdentityFingerprint(v1),
    );
  });

  it('rejects blank identity inputs rather than manufacturing unstable fallback people', () => {
    expect(() => deriveVisualIdentity('', 'visual-dna-v1')).toThrow(
      /personId/i,
    );
    expect(() => deriveVisualIdentity('person-0123456789ab', '')).toThrow(
      /seedVersion/i,
    );
  });
});
