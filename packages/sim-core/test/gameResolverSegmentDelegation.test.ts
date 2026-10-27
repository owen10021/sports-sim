import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('ResolveScheduledGame segment delegation', () => {
  it('uses the Package G segment primitive instead of owning a second play loop', () => {
    const source = readFileSync(
      new URL('../src/gameResolver.ts', import.meta.url),
      'utf8',
    );

    expect(source).toContain('resolveGameSegmentChange');
    expect(source).not.toMatch(/from ['"]\.\/playResolver['"]/);
    expect(source).not.toContain('resolvePlay(');
  });
});
