import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deriveTeamTheme } from '../src/design/teamTheme';
import { PACKAGE_F_PLAYABLE_FRANCHISES } from '../src/product/productCareerConfig';
import {
  availabilityPresentation,
  humanizeTeamValue,
} from '../src/team/playerPresenter';

const MOBILE = join(__dirname, '..');
const DESIGN = join(MOBILE, 'src', 'design');

const stripComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const AI_JANK_PHRASES = [
  'GM Snapshot',
  'Roster decisions without hidden ratings',
  '0 current staff views',
  'No known concern',
  '(synthetic)',
  'Development build',
  'Why this game is different',
  'How much you watch never changes the result',
  'This profile does not bypass',
  'recorded league facts',
  'accepted season history',
  'organization knowledge view',
  'legitimately available',
  'authoritative selection',
  'wall-clock simulation',
  'current views',
  'canonical player profile',
  'recorded medical episode',
  'How was this determined?',
  'how they are determined',
] as const;

const findAiJank = (source: string): readonly string[] => {
  const visible = stripComments(source);
  return AI_JANK_PHRASES.filter((phrase) => visible.includes(phrase));
};

describe('R1 football language', () => {
  it('rejects the old player-profile AI/admin grammar', () => {
    const profile = readFileSync(
      join(MOBILE, 'app', '(tabs)', 'team', 'player', '[playerId].tsx'),
      'utf8',
    );
    for (const forbidden of [
      'GM Snapshot',
      '0 current staff views',
      'No resolved-game participation',
      'Authority Paths',
      'Available',
      'Not available',
    ])
      expect(profile).not.toContain(forbidden);
  });

  it('uses compact football position/status language instead of enum prose', () => {
    expect(humanizeTeamValue('defensive_line')).toBe('DL');
    expect(humanizeTeamValue('offensive_line')).toBe('OL');
    expect(humanizeTeamValue('running_back')).toBe('RB');
    expect(humanizeTeamValue('wide_receiver')).toBe('WR');
    expect(humanizeTeamValue('practice_squad')).toBe('Practice squad');
  });

  it('uses football availability language instead of machine-like phrasing', () => {
    expect(availabilityPresentation('no_known_concern').label).toBe(
      'No designation',
    );
    expect(availabilityPresentation('full').label).toBe('Full go');
  });

  it('removes development-only synthetic markers from normal display names', () => {
    expect(humanizeTeamValue('Beck Hartwell (synthetic)')).toBe(
      'Beck Hartwell',
    );
    expect(humanizeTeamValue('Northfield (SYNTHETIC)')).toBe('Northfield');
  });

  it('renders common football roles as football abbreviations', () => {
    expect(humanizeTeamValue('quarterback')).toBe('QB');
    expect(humanizeTeamValue('tight_end')).toBe('TE');
    expect(humanizeTeamValue('offensive_tackle')).toBe('OT');
    expect(humanizeTeamValue('defensive_end')).toBe('DE');
    expect(humanizeTeamValue('cornerback')).toBe('CB');
    expect(humanizeTeamValue('long_snapper')).toBe('LS');
  });

  it('keeps the recovered player-facing surfaces free of the curated AI-jank phrases', () => {
    const surfaces = [
      join(MOBILE, 'src', 'onboarding', 'WelcomeFlow.tsx'),
      join(MOBILE, 'src', 'screens', 'TodayScreen.tsx'),
      join(MOBILE, 'src', 'career', 'CareerScreen.tsx'),
      join(MOBILE, 'app', '(tabs)', 'team', 'index.tsx'),
      join(MOBILE, 'src', 'team', 'RosterHeader.tsx'),
      join(MOBILE, 'src', 'team', 'RosterRow.tsx'),
      join(MOBILE, 'app', '(tabs)', 'team', 'player', '[playerId].tsx'),
      join(MOBILE, 'src', 'team', 'FootballOperationsLauncher.tsx'),
      join(MOBILE, 'app', '(tabs)', 'league', 'season', '[season].tsx'),
      join(MOBILE, 'app', '(tabs)', 'league', 'team', '[organizationId].tsx'),
      join(
        MOBILE,
        'app',
        '(tabs)',
        'front-office',
        'prospect',
        '[playerId].tsx',
      ),
      join(MOBILE, 'app', '(tabs)', 'front-office', 'draft.tsx'),
      join(MOBILE, 'app', '(tabs)', 'front-office', 'contracts.tsx'),
      join(MOBILE, 'src', 'screens', 'HelpScreen.tsx'),
    ];
    for (const surface of surfaces)
      expect(findAiJank(readFileSync(surface, 'utf8')), surface).toEqual([]);
  });

  it('proves the AI-jank guard fails when a forbidden player-facing phrase is injected', () => {
    expect(findAiJank('const title = "GM Snapshot";')).toEqual(['GM Snapshot']);
    expect(findAiJank('// GM Snapshot in a comment only')).toEqual([]);
  });
});

describe('R1 club identity', () => {
  it('gives each playable club its own compact identity and readable theme', () => {
    const identities = PACKAGE_F_PLAYABLE_FRANCHISES.map(
      (club) =>
        club as typeof club & {
          abbreviation?: string;
          colors?: { primary?: string; secondary?: string };
        },
    );
    expect(identities.map((club) => club.abbreviation)).toEqual(['NFD', 'SPT']);
    const north = deriveTeamTheme(identities[0]?.colors ?? {});
    const south = deriveTeamTheme(identities[1]?.colors ?? {});
    expect(north.fallback).toBe(false);
    expect(south.fallback).toBe(false);
    expect(north.accent).not.toBe(south.accent);
  });

  it('mounts the selected-club product theme inside ProductProvider', () => {
    const root = readFileSync(join(MOBILE, 'app', '_layout.tsx'), 'utf8');
    expect(root).toContain('ProductThemeProvider');
    expect(root.indexOf('<ProductThemeProvider>')).toBeGreaterThan(
      root.indexOf('<ProductProvider>'),
    );
  });
});

describe('R1 football-native primitives', () => {
  for (const name of [
    'ClubMasthead',
    'FootballSection',
    'StatStrip',
    'FilterChip',
  ]) {
    it(`${name} exists and stays inside the product design system`, () => {
      const path = join(DESIGN, 'components', `${name}.tsx`);
      expect(existsSync(path), `${name} missing`).toBe(true);
      if (!existsSync(path)) return;
      const source = readFileSync(path, 'utf8');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
      expect(source).not.toMatch(/numberOfLines=\{?1\}?/);
      if (/Pressable/.test(source))
        expect(source).toMatch(/touch\.min|minHeight:\s*44/);
    });
  }
});
