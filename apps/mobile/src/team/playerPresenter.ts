import type {
  PackageFAction,
  PackageFAvailability,
  PackageFPlayerProfile,
  PackageFRosterRow,
} from '@sport-sim/sim-core';
import type { Tone } from '../design/tone';

export interface AvailabilityPresentation {
  readonly label: string;
  readonly tone: Tone;
}

const AVAILABILITY: Readonly<
  Record<PackageFAvailability, AvailabilityPresentation>
> = {
  full: { label: 'Full availability', tone: 'good' },
  limited: { label: 'Limited', tone: 'warning' },
  out: { label: 'Out', tone: 'danger' },
  under_review: { label: 'Under review', tone: 'warning' },
  no_known_concern: { label: 'No known concern', tone: 'neutral' },
  not_known: { label: 'Availability unknown', tone: 'neutral' },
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

const words = (value: string): string =>
  value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export function rosterRowAccessibilityLabel(row: PackageFRosterRow): string {
  const availability = availabilityPresentation(row.availability).label;
  const staff =
    row.staffViews.conflictingTopicCount > 0
      ? `${row.staffViews.conflictingTopicCount} conflicting staff ${row.staffViews.conflictingTopicCount === 1 ? 'view' : 'views'}`
      : `${row.staffViews.currentCount} current staff ${row.staffViews.currentCount === 1 ? 'view' : 'views'}`;
  const attention =
    row.attention.length === 0
      ? 'No special attention flagged'
      : `Attention: ${row.attention.map(words).join(', ')}`;
  return [
    row.name,
    row.primaryRole,
    `age ${row.ageYears}`,
    words(row.rosterStatus),
    availability,
    staff,
    attention,
  ].join('. ');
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
      value: `${snapshot.primaryRole} · ${snapshot.rosterStatus === null ? words(snapshot.relationship) : words(snapshot.rosterStatus)}`,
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
          : snapshot.attention.map(words).join(', '),
      tone: snapshot.attention.length === 0 ? 'neutral' : 'accent',
    },
  ];
}

export const humanizeTeamValue = (value: unknown): string => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return value.toLocaleString('en-US');
  return words(String(value));
};
