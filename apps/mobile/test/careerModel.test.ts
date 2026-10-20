import { describe, expect, it } from 'vitest';
import {
  entityId,
  type PackageFHistoryIndexView,
  type PackageFOrganizationDirectory,
  type PackageFOrganizationMapView,
} from '@sport-sim/sim-core';
import { buildCareerModel } from '../src/career/careerModel';
import { defaultPreferencesFor } from '../src/preferences/productPreferences';
import { PACKAGE_F_PLAYABLE_FRANCHISES } from '../src/product/productCareerConfig';

const NORTHFIELD = PACKAGE_F_PLAYABLE_FRANCHISES[0]!;
const GM = NORTHFIELD.gmPersonId;
const NF = NORTHFIELD.organizationId;

const directory: PackageFOrganizationDirectory = {
  organizations: [
    { organizationId: NF, name: 'Northfield Ironmen', own: true },
    {
      organizationId: entityId('org-southport'),
      name: 'Southport Gulls',
      own: false,
    },
  ],
};

const organizationMap: PackageFOrganizationMapView = {
  meta: {
    asOf: '2027-09-12',
    worldRevision: 7,
    organizationId: NF,
    actorPersonId: GM,
    knowledgeAsOf: '2027-09-12',
  },
  categories: [
    {
      category: 'roster',
      people: [
        {
          personId: GM,
          personName: 'Owen Rock',
          roleTitles: ['General Manager'],
          rights: ['approve', 'execute'],
        },
      ],
    },
    {
      category: 'contract',
      people: [
        {
          personId: GM,
          personName: 'Owen Rock',
          roleTitles: ['General Manager'],
          rights: ['approve'],
        },
      ],
    },
  ],
};

const history: PackageFHistoryIndexView = {
  seasons: [
    {
      season: 2027,
      games: 1,
      transactions: 4,
      draftSelections: 2,
      staffRoleChanges: 3,
    },
  ],
};

describe('Recovery R1 Career model', () => {
  it('shows only real current role, club, date and authority facts', () => {
    const model = buildCareerModel({
      preferences: defaultPreferencesFor(NORTHFIELD),
      directory,
      organizationMap,
      historyIndex: history,
      view: { simDate: '2027-09-12' },
    });

    expect(model.gmName).toBe('Owen Rock');
    expect(model.clubName).toBe('Northfield Ironmen');
    expect(model.roleTitle).toBe('General Manager');
    expect(model.simDate).toBe('Sunday, September 12, 2027');
    expect(model.authority).toEqual([
      { area: 'Contracts', rights: 'Approve' },
      { area: 'Roster', rights: 'Approve · Execute' },
    ]);
  });

  it('collapses the complete recorded rights set into natural game language', () => {
    const fullControl: PackageFOrganizationMapView = {
      ...organizationMap,
      categories: [
        {
          category: 'roster',
          people: [
            {
              personId: GM,
              personName: 'Owen Rock',
              roleTitles: ['General Manager'],
              rights: [
                'propose',
                'advise',
                'approve',
                'execute',
                'communicate',
              ],
            },
          ],
        },
      ],
    };
    const model = buildCareerModel({
      preferences: defaultPreferencesFor(NORTHFIELD),
      directory,
      organizationMap: fullControl,
      historyIndex: history,
      view: { simDate: '2027-09-12' },
    });

    expect(model.authority).toEqual([
      { area: 'Roster', rights: 'Full control' },
    ]);
  });

  it('summarizes only recorded history and never invents future career systems', () => {
    const model = buildCareerModel({
      preferences: defaultPreferencesFor(NORTHFIELD),
      directory,
      organizationMap,
      historyIndex: history,
      view: { simDate: '2027-09-12' },
    });

    expect(model.history).toEqual([
      { season: '2027', detail: '1 game · 4 transactions · 2 draft picks' },
    ]);
    const shown = JSON.stringify(model).toLowerCase();
    for (const forbidden of [
      'owner approval',
      'reputation',
      'job offer',
      'firing risk',
      'promise',
      'relationship',
      'interview',
    ])
      expect(shown).not.toContain(forbidden);
  });

  it('degrades honestly when authority or history is empty', () => {
    const model = buildCareerModel({
      preferences: defaultPreferencesFor(NORTHFIELD),
      directory,
      organizationMap: { ...organizationMap, categories: [] },
      historyIndex: { seasons: [] },
      view: { simDate: '2027-09-12' },
    });

    expect(model.roleTitle).toBe('General Manager');
    expect(model.authority).toEqual([]);
    expect(model.history).toEqual([]);
  });
});
