import { TONE_SPOKEN, type Tone } from '../design/tone';

const sentenceCase = (value: string): string => {
  const words = value.replaceAll('_', ' ').trim();
  return words.length === 0 ? words : words[0]!.toUpperCase() + words.slice(1);
};

const compact = (parts: readonly (string | null | undefined)[]): string[] =>
  parts.filter(
    (part): part is string =>
      part !== null && part !== undefined && part.length > 0,
  );

export function decisionSemanticLabel(input: {
  readonly title: string;
  readonly detail?: string;
  readonly status?: string;
  readonly tone?: Tone;
}): string {
  const body = compact([input.status, input.title, input.detail]).join('. ');
  return `${TONE_SPOKEN[input.tone ?? 'neutral']}${body}`;
}

export const commandDecisionAccessibilityLabel = decisionSemanticLabel;

export function rosterSemanticLabel(input: {
  readonly name: string;
  readonly role: string;
  readonly rosterStatus: string;
  readonly availability: string;
}): string {
  return `${input.name}. ${input.role}. ${sentenceCase(input.rosterStatus)} roster. ${sentenceCase(input.availability)} availability.`;
}

export function rosterAccessibilityLabel(input: {
  readonly name: string;
  readonly role: string;
  readonly ageYears: number;
  readonly rosterStatus: string;
  readonly availability: string;
  readonly currentStaffViews: number;
  readonly conflictingStaffViews: number;
  readonly attention: readonly string[];
}): string {
  const base = rosterSemanticLabel(input);
  const staff =
    input.conflictingStaffViews > 0
      ? `${input.conflictingStaffViews} conflicting staff ${input.conflictingStaffViews === 1 ? 'view' : 'views'}.`
      : input.currentStaffViews > 0
        ? `${input.currentStaffViews} staff ${input.currentStaffViews === 1 ? 'report' : 'reports'} on file.`
        : null;
  const attention =
    input.attention.length === 0
      ? null
      : `Attention: ${input.attention.map(sentenceCase).join(', ')}.`;
  return compact([
    `${input.name}.`,
    `${input.role}.`,
    `age ${input.ageYears}.`,
    `${base.split('. ').slice(2).join('. ')}`,
    staff,
    attention,
  ]).join(' ');
}

export function medicalSemanticLabel(input: {
  readonly name: string;
  readonly role: string;
  readonly availability: string;
  readonly observation: string;
  readonly recommendation: string;
  readonly clearance: string;
  readonly usage: string;
}): string {
  return [
    `${input.name}.`,
    `${input.role}.`,
    `${sentenceCase(input.availability)} availability.`,
    `Medical observation: ${input.observation}.`,
    `Recommendation: ${input.recommendation}.`,
    `Clearance: ${input.clearance}.`,
    `Actual usage: ${input.usage}.`,
  ].join(' ');
}

export const medicalAccessibilityLabel = medicalSemanticLabel;

export function warRoomProspectSemanticLabel(input: {
  readonly name: string;
  readonly tier: number;
  readonly role: string | null;
  readonly need: string;
  readonly staffViewCount: number;
  readonly selected?: boolean;
}): string {
  const parts = [
    input.selected ? 'Selected.' : null,
    `${input.name}.`,
    `Tier ${input.tier}.`,
    `${input.role ?? 'Role unresolved'}.`,
    `${sentenceCase(input.need)} need.`,
    `${input.staffViewCount} staff ${input.staffViewCount === 1 ? 'view' : 'views'}.`,
  ];
  return compact(parts).join(' ');
}

export const warRoomProspectAccessibilityLabel = warRoomProspectSemanticLabel;
