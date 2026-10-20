import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  join(__dirname, '..', 'app', '(tabs)', 'team', 'index.tsx'),
  'utf8',
);

describe('Recovery R1 roster scroll performance contract', () => {
  it('keeps live gesture offset in a ref instead of React state', () => {
    expect(source).toMatch(/scrollOffsetRef\s*=\s*useRef/);
    expect(source).not.toMatch(
      /\[scrollOffset,\s*setScrollOffset\]\s*=\s*useState/,
    );
    expect(source).not.toContain('setScrollOffset(');
  });

  it('does not feed live offset back into FlatList as contentOffset', () => {
    expect(source).not.toMatch(/contentOffset\s*=\s*\{/);
    expect(source).toContain('scrollToOffset');
  });

  it('onScroll mutates only the offset ref and never React state', () => {
    const start = source.indexOf('const onScroll');
    const end = source.indexOf('\n\n  const setQuery', start);
    expect(start).toBeGreaterThan(-1);
    const handler = source.slice(start, end);
    expect(handler).toContain('scrollOffsetRef.current');
    expect(handler).not.toMatch(/set[A-Z]\w*\(/);
  });

  it('persists position at controlled scroll boundaries and before opening a player', () => {
    expect(source).toContain('onScrollEndDrag={persistScrollPosition}');
    expect(source).toContain('onMomentumScrollEnd={persistScrollPosition}');
    const openStart = source.indexOf('const rememberAndOpen');
    const scrollStart = source.indexOf('const onScroll', openStart);
    const open = source.slice(openStart, scrollStart);
    expect(open).toContain('scrollOffsetRef.current');
    expect(open).toContain('saveRosterState');
  });
});
