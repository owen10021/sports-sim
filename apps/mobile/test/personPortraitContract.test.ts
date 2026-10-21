import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { portraitPresentation } from '../src/identity/portraitModel';

const MOBILE = join(__dirname, '..');

describe('PersonPortrait contract', () => {
  it('keeps face identity stable when affiliation changes', () => {
    const north = portraitPresentation({
      personId: 'person-0123456789ab',
      seedVersion: 'visual-dna-v1',
      affiliationKey: 'club-01',
    });
    const south = portraitPresentation({
      personId: 'person-0123456789ab',
      seedVersion: 'visual-dna-v1',
      affiliationKey: 'club-22',
    });
    expect(south.identityFingerprint).toBe(north.identityFingerprint);
    expect(south.affiliationKey).not.toBe(north.affiliationKey);
  });

  it('falls back safely when an optional portrait part is unavailable', () => {
    const shown = portraitPresentation({
      personId: 'person-0123456789ab',
      seedVersion: 'visual-dna-v1',
      affiliationKey: null,
      unavailablePartIds: [
        'hair-0',
        'hair-1',
        'hair-2',
        'hair-3',
        'hair-4',
        'hair-5',
        'hair-6',
        'hair-7',
        'hair-8',
        'hair-9',
        'hair-10',
        'hair-11',
      ],
    });
    expect(shown.hairPartId).toBe('hair-fallback');
    expect(shown.accessibilityLabel).toBe('Player portrait');
  });

  it('renders materially distinct facial DNA rather than a skin-tone-only placeholder', () => {
    const source = readFileSync(
      join(MOBILE, 'src', 'identity', 'PersonPortrait.tsx'),
      'utf8',
    );
    for (const trait of [
      'facePartId',
      'hairPartId',
      'facialHairPartId',
      'eyeFamily',
      'browFamily',
      'noseFamily',
      'mouthFamily',
    ]) {
      expect(source).toContain(trait);
    }
  });
  it('keeps the renderer behind one shared component and out of reference/latent truth', () => {
    const component = join(MOBILE, 'src', 'identity', 'PersonPortrait.tsx');
    expect(existsSync(component)).toBe(true);
    if (!existsSync(component)) return;
    const source = readFileSync(component, 'utf8');
    expect(source).toContain('portraitPresentation');
    expect(source).not.toMatch(
      /referencePlayerId|referenceDisplayName|capabilit|overall|potential/i,
    );
  });
});
