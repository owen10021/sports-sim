import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseImports } from './support/routeBoundary';

const MOBILE = join(__dirname, '..');
const APP = join(MOBILE, 'app');
const SRC = join(MOBILE, 'src');

const read = (path: string) => readFileSync(path, 'utf8');

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory()
      ? files(full)
      : /\.(ts|tsx)$/.test(entry)
        ? [full]
        : [];
  });

const posix = (path: string) => relative(MOBILE, path).replace(/\\/g, '/');

describe('four-tab shell', () => {
  const layout = read(join(APP, '(tabs)', '_layout.tsx'));
  const screens = [
    ...layout.matchAll(
      /<Tabs\.Screen\s+name="([^"]+)"\s+options=\{\{\s*title:\s*'([^']+)'/g,
    ),
  ].map((m) => [m[1], m[2]]);

  it('is permanently Command, Team, Front Office, League, in that order', () => {
    expect(screens).toEqual([
      ['command', 'Command'],
      ['team', 'Team'],
      ['front-office', 'Front Office'],
      ['league', 'League'],
    ]);
  });

  it('gives every tab its own stack and an index screen', () => {
    for (const [name] of screens) {
      const dir = join(APP, '(tabs)', name!);
      const entries = readdirSync(dir);
      expect(entries).toContain('index.tsx');
      expect(entries).toContain('_layout.tsx');
    }
  });

  it('does not vary the structure by team: the layout never reads team identity', () => {
    expect(layout).not.toMatch(/organizationId|franchise|displayName/i);
  });

  it('opens through the launch gate and lands on the Command tab', () => {
    const index = read(join(APP, 'index.tsx'));
    expect(index).toContain('WelcomeFlow');
    expect(index).toContain("'/command'");
    const gate = read(join(SRC, 'onboarding', 'WelcomeFlow.tsx'));
    expect(gate).toContain('<Redirect href={home}');
  });

  it('registers the GM Academy as a reachable route', () => {
    expect(read(join(APP, 'help.tsx'))).toContain('HelpScreen');
    expect(read(join(APP, '_layout.tsx'))).toContain('name="help"');
  });

  it('keeps developer tools out of the production tab bar', () => {
    expect(screens.map((s) => s[0])).not.toContain('diagnostics');
    const command = read(join(SRC, 'screens', 'CommandScreen.tsx'));
    // The only way in is a development-only row.
    expect(command).toMatch(/__DEV__\s*&&/);
    const entry = 'router.push(DIAGNOSTICS)';
    expect(command.split(entry)).toHaveLength(2);
    expect(command.indexOf(entry)).toBeGreaterThan(command.indexOf('__DEV__'));
  });
});

describe('production surfaces use the design system, not the diagnostic grammar', () => {
  const production = [
    ...files(APP).filter((f) => !f.endsWith('diagnostics.tsx')),
    ...files(join(SRC, 'screens')),
    ...files(join(SRC, 'onboarding')),
    ...files(join(SRC, 'design')),
  ];

  it('finds the production files', () => {
    expect(production.length).toBeGreaterThanOrEqual(15);
  });

  it('none imports the legacy generic Card / Row / Button kit', () => {
    const offenders = production.filter((file) =>
      parseImports(read(file)).some((ref) => /(^|\/)ui$/.test(ref.specifier)),
    );
    expect(offenders.map(posix)).toEqual([]);
  });

  it('none hard-codes a colour outside the tokens and the theme derivation', () => {
    const allowed = new Set([
      'src/design/tokens.ts',
      'src/design/teamTheme.ts',
    ]);
    const offenders = production
      .filter((file) => !allowed.has(posix(file)))
      .filter((file) => /#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(read(file)));
    expect(offenders.map(posix)).toEqual([]);
  });
});

describe('pure presentation logic stays pure', () => {
  const pure = [
    'src/design/tokens.ts',
    'src/design/teamTheme.ts',
    'src/design/formatters.ts',
    'src/design/tone.ts',
    'src/navigation/navigationMemory.ts',
  ];

  it('imports neither react-native nor the simulation', () => {
    for (const file of pure) {
      const specifiers = parseImports(read(join(MOBILE, file))).map(
        (r) => r.specifier,
      );
      expect(specifiers.filter((s) => /react|expo|sim-core/.test(s))).toEqual(
        [],
      );
    }
  });

  it('formatters never use Intl or locale lookups', () => {
    const source = read(join(SRC, 'design', 'formatters.ts'))
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(source).not.toMatch(/\bIntl\b|toLocale|Date\.now\(|new Date\(\)/);
  });

  it('navigation memory holds view state only: no world, command or persistence vocabulary', () => {
    const source = read(join(SRC, 'navigation', 'navigationMemory.ts'))
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(source).not.toMatch(
      /sqlite|persist|submit|execute|FootballWorld|Command/i,
    );
  });
});

describe('touch targets', () => {
  it('every pressable design component enforces the 44 point minimum', () => {
    for (const name of [
      'DecisionRow',
      'EvidenceRow',
      'ProductNotice',
      'StickyActionBar',
    ]) {
      const source = read(join(SRC, 'design', 'components', `${name}.tsx`));
      expect(source, name).toMatch(
        /touch\.min|minHeight:\s*(?:4[4-9]|[5-9]\d)/,
      );
    }
  });
});

describe('front office workspaces are actionable, not decorative', () => {
  it('wires trade negotiation to the real ProductSession offer path', () => {
    const source = read(join(APP, '(tabs)', 'front-office', 'trade.tsx'));
    expect(source).toContain('product.postTradeOffer');
    expect(source).toContain('Send trade proposal');
  });

  it('wires contract and free-agency actions to real ProductSession commands', () => {
    const contracts = read(
      join(APP, '(tabs)', 'front-office', 'contracts.tsx'),
    );
    const freeAgency = read(
      join(APP, '(tabs)', 'front-office', 'free-agency.tsx'),
    );
    expect(contracts).toContain('product.submitContractOffer');
    expect(freeAgency).toContain('product.submitContractOffer');
    expect(freeAgency).toContain('product.withdrawContractOffer');
    expect(freeAgency).toContain('product.resolveFreeAgencyMarket');
    expect(freeAgency).toContain('product.commitContractSigning');
  });
});
