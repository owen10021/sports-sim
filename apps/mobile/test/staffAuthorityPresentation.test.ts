import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  authorityAreaLabel,
  authoritySummary,
  groupAuthorityAreas,
  primaryStaffRoleLabel,
  staffSinceLabel,
} from '../src/league/leaguePresenter';

const MOBILE = join(__dirname, '..');
const personSource = () =>
  readFileSync(join(MOBILE, 'app/(tabs)/league/person/[personId].tsx'), 'utf8');

describe('staff authority presentation', () => {
  it('groups authority areas that share the exact same rights', () => {
    const grouped = groupAuthorityAreas([
      {
        category: 'organizational_plan',
        rights: ['propose', 'advise', 'communicate'],
      },
      {
        category: 'acquisition',
        rights: ['propose', 'advise', 'communicate'],
      },
      {
        category: 'contract',
        rights: [
          'propose',
          'advise',
          'approve',
          'veto',
          'execute',
          'communicate',
        ],
      },
    ]);

    expect(grouped).toEqual([
      {
        categories: ['organizational_plan', 'acquisition'],
        summary: 'Propose · Advise · Communicate',
      },
      { categories: ['contract'], summary: 'Full control' },
    ]);
  });

  it('does not merge authority groups when the rights differ', () => {
    const grouped = groupAuthorityAreas([
      { category: 'roster', rights: ['propose', 'execute'] },
      { category: 'contract', rights: ['propose', 'approve'] },
    ]);

    expect(grouped).toHaveLength(2);
    expect(grouped.map((group) => group.categories)).toEqual([
      ['roster'],
      ['contract'],
    ]);
  });

  it('compresses a single missing decision right without changing its meaning', () => {
    expect(
      authoritySummary([
        'propose',
        'advise',
        'approve',
        'execute',
        'communicate',
      ]),
    ).toBe('All except veto');
  });

  it('separates grouped authority area names with football-readable punctuation', () => {
    expect(authorityAreaLabel(['organizational_plan', 'acquisition'])).toBe(
      'Organizational Plan · Acquisition',
    );
  });

  it('uses the current football role as the staff-profile subtitle', () => {
    expect(primaryStaffRoleLabel([{ title: 'general_manager' }])).toBe(
      'General Manager',
    );
    expect(primaryStaffRoleLabel([])).toBe('League staff');
  });

  it('renders permission level before the secondary authority-area line', () => {
    const source = personSource();
    const summaryIndex = source.indexOf('{group.summary}');
    const areaIndex = source.indexOf('authorityAreaLabel(group.categories)');

    expect(source).toContain('groupAuthorityAreas');
    expect(summaryIndex).toBeGreaterThan(-1);
    expect(areaIndex).toBeGreaterThan(summaryIndex);
    expect(source).not.toContain('group.categories.map');
    expect(source).not.toContain('<EvidenceRow');
  });

  it('formats current staff tenure as a compact month and year', () => {
    expect(staffSinceLabel([{ startDate: '2027-01-01' }])).toBe('Jan 2027');
    expect(staffSinceLabel([])).toBe('—');
  });

  it('uses tenure in the profile facts instead of repeating the current-role count', () => {
    const source = personSource();

    expect(source).toContain("label: 'Since'");
    expect(source).not.toContain("label: 'Current roles'");
    expect(source).toContain('staffSinceLabel');
  });

  it('does not repeat a single current role as a dedicated section', () => {
    const source = personSource();

    expect(source).toContain('person.currentRoles.length > 1');
    expect(source).not.toContain('<SectionTitle title="Current role" />');
  });

  it('shows career history only for completed prior roles', () => {
    const source = personSource();

    expect(source).toContain('previousRoles');
    expect(source).toContain('role.endDate !== null');
    expect(source).toContain('<SectionTitle');
    expect(source).toContain('title="Career history"');
    expect(source).toContain('previousRoles.length > 0');
    expect(source).not.toContain('title="Role history"');
  });
});
