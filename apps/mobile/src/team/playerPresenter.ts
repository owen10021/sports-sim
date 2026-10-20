import type {
  PackageFAction,
  PackageFAvailability,
  PackageFPlayerProfile,
  PackageFRosterRow,
} from '@sport-sim/sim-core';
import { rosterAccessibilityLabel } from '../accessibility/semanticLabels';
import {
  footballDisplayName,
  footballValue,
  roleLabel,
  rosterStatusLabel,
} from '../design/footballLanguage';
import type { Tone } from '../design/tone';

export interface AvailabilityPresentation {
  readonly label: string;
  readonly tone: Tone;
}

const AVAILABILITY: Readonly<
  Record<PackageFAvailability, AvailabilityPresentation>
> = {
  full: { label: 'Full go', tone: 'good' },
  limited: { label: 'Limited', tone: 'warning' },
  out: { label: 'Out', tone: 'danger' },
  under_review: { label: 'Under review', tone: 'warning' },
  no_known_concern: { label: 'No designation', tone: 'neutral' },
  not_known: { label: 'Unknown', tone: 'neutral' },
};

export const availabilityPresentation = (
  availability: PackageFAvailability,
): AvailabilityPresentation => AVAILABILITY[availability];

export function actionVerb(action: PackageFAction): string {
  switch (action.requiredRight) {
    case 'advise':
      return 'Recommend';
    case 'propose':
      return 'Propose';
    case 'execute':
      return 'Execute';
    case 'approve':
      return 'Approve';
    case 'veto':
      return 'Veto';
    case 'communicate':
      return 'Communicate';
  }
}

export interface PlayerActionPresentation {
  readonly title: string;
  readonly status: string;
  readonly detail: string;
  readonly tone: Tone;
}

export function playerActionPresentation(
  action: PackageFAction,
): PlayerActionPresentation {
  const verb = actionVerb(action);
  const area = footballValue(action.category);
  const right = footballValue(action.requiredRight);
  return action.enabled
    ? {
        title: `${verb} ${area}`,
        status: 'Your call',
        detail: `${verb} authority is part of your current role.`,
        tone: 'accent',
      }
    : {
        title: `${verb} ${area}`,
        status: 'Outside your role',
        detail: `Needs ${right} authority.`,
        tone: 'neutral',
      };
}

export function rosterRowAccessibilityLabel(row: PackageFRosterRow): string {
  return rosterAccessibilityLabel({
    name: footballDisplayName(row.name),
    role: roleLabel(row.primaryRole),
    ageYears: row.ageYears,
    rosterStatus: rosterStatusLabel(row.rosterStatus),
    availability: availabilityPresentation(row.availability).label,
    currentStaffViews: row.staffViews.currentCount,
    conflictingStaffViews: row.staffViews.conflictingTopicCount,
    attention: row.attention,
  });
}

export interface RosterRowPresentation {
  readonly name: string;
  readonly role: string;
  readonly age: string;
  readonly status: string;
  readonly availability: AvailabilityPresentation;
  readonly contract: string | null;
  readonly staffSignal: string | null;
  readonly spoken: string;
}

export function rosterRowPresentation(
  row: PackageFRosterRow,
): RosterRowPresentation {
  const years = row.contract?.yearsRemaining ?? null;
  const contract =
    row.contract !== null && years === 1
      ? `Final year · through ${row.contract.finalSeason}`
      : null;
  const conflicts = row.staffViews.conflictingTopicCount;
  return {
    name: footballDisplayName(row.name),
    role: roleLabel(row.primaryRole),
    age: String(row.ageYears),
    status: rosterStatusLabel(row.rosterStatus),
    availability: availabilityPresentation(row.availability),
    contract,
    staffSignal:
      conflicts > 0
        ? `${conflicts} staff disagreement${conflicts === 1 ? '' : 's'}`
        : null,
    spoken: rosterRowAccessibilityLabel(row),
  };
}

export interface SnapshotLine {
  readonly label: string;
  readonly value: string;
  readonly tone: Tone;
}

export function playerSnapshotLines(
  profile: PackageFPlayerProfile,
): readonly SnapshotLine[] {
  const snapshot = profile.snapshot;
  const availability = availabilityPresentation(snapshot.availability);
  const staffValue =
    snapshot.staffViews.conflictingTopicCount > 0
      ? `${snapshot.staffViews.currentCount} views · ${snapshot.staffViews.conflictingTopicCount} conflict${snapshot.staffViews.conflictingTopicCount === 1 ? '' : 's'}`
      : `${snapshot.staffViews.currentCount} current view${snapshot.staffViews.currentCount === 1 ? '' : 's'}`;
  return [
    {
      label: 'Role',
      value: `${roleLabel(snapshot.primaryRole)} · ${snapshot.rosterStatus === null ? footballValue(snapshot.relationship) : rosterStatusLabel(snapshot.rosterStatus)}`,
      tone: 'neutral',
    },
    { label: 'Age', value: String(snapshot.ageYears), tone: 'neutral' },
    {
      label: 'Availability',
      value: availability.label,
      tone: availability.tone,
    },
    {
      label: 'Staff view',
      value: staffValue,
      tone:
        snapshot.staffViews.conflictingTopicCount > 0 ? 'warning' : 'neutral',
    },
    {
      label: 'Attention',
      value:
        snapshot.attention.length === 0
          ? 'Nothing urgent'
          : snapshot.attention.map(footballValue).join(', '),
      tone: snapshot.attention.length === 0 ? 'neutral' : 'accent',
    },
  ];
}

export const humanizeTeamValue = (value: unknown): string => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return value.toLocaleString('en-US');
  return footballValue(String(value));
};
