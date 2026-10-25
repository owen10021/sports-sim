import { describe, expect, it } from 'vitest';
import { ROSTER_DESIGNATIONS } from '../src/roster';

describe('Reserve/Injured authoritative designation contract', () => {
  it('represents injured reserve explicitly instead of flattening it to generic reserve', () => {
    expect(ROSTER_DESIGNATIONS).toContain('injured');
  });
});
