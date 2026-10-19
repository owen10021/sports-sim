import type {
  FootballPlayerStatistics,
  PackageFGameCastFrame,
  PackageFSundayProofHighlight,
} from '@sport-sim/sim-core';

export const formatGameClock = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
};

export const formatDownDistance = (down: number, yardsToGo: number): string =>
  `${down}${down === 1 ? 'st' : down === 2 ? 'nd' : down === 3 ? 'rd' : 'th'} & ${yardsToGo}`;

const humanize = (value: string): string => value.replaceAll('_', ' ');

export const describeGameCastFrame = (frame: PackageFGameCastFrame): string => {
  const parts = [humanize(frame.resultKind), `${frame.yardsGained} yards`];
  if (frame.touchdown) parts.push('touchdown');
  if (frame.turnover !== null) parts.push(humanize(frame.turnover));
  if (frame.safety) parts.push('safety');
  if (frame.penalty !== null)
    parts.push(
      frame.penaltyAccepted ? 'accepted penalty' : 'penalty declined/offset',
    );
  return parts.join(' · ');
};

export const describePlayerStatLine = (
  stat: FootballPlayerStatistics,
): string => {
  const parts: string[] = [];
  if (stat.passAttempts > 0)
    parts.push(
      `${stat.completions}/${stat.passAttempts}, ${stat.passingYards} pass yds`,
    );
  if (stat.rushAttempts > 0)
    parts.push(`${stat.rushAttempts} rush, ${stat.rushingYards} yds`);
  if (stat.targets > 0) parts.push(`${stat.receptions}/${stat.targets} rec`);
  if (stat.tackles > 0) parts.push(`${stat.tackles} tackles`);
  return parts.length > 0
    ? parts.join(' · ')
    : `${stat.participationPlays} plays`;
};

export const describeSundayProof = (
  highlight: PackageFSundayProofHighlight,
): string =>
  `${highlight.reasons.map(humanize).join(', ')} · ${humanize(highlight.resultKind)} · ${highlight.inputRefs.length} recorded input${highlight.inputRefs.length === 1 ? '' : 's'}`;
