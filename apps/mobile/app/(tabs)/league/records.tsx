import { EvidenceRow } from '../../../src/design/components/EvidenceRow';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { LeagueAreaNav } from '../../../src/league/LeagueAreaNav';
import { useProduct } from '../../../src/product/ProductProvider';

export default function RecordsRoute() {
  const product = useProduct();
  const records = product.recordsView();
  const name = (id: string): string =>
    product.directory?.organizations.find(
      (organization) => organization.organizationId === id,
    )?.name ?? 'Unknown club';
  return (
    <Screen
      title="Records"
      subtitle="Only milestones supportable from retained game facts"
    >
      <LeagueAreaNav active="Records" />
      {records === null ? (
        <StatusLine
          tone="neutral"
          label="Record data is unavailable until the career is ready."
        />
      ) : (
        <>
          <SectionHeader
            title="Recorded league marks"
            detail={`${records.gamesRecorded} games retained`}
          />
          <EvidenceRow
            label="Highest team score"
            value={
              records.highestTeamScore === null
                ? 'Not recorded yet'
                : `${records.highestTeamScore.points} · ${name(records.highestTeamScore.organizationId)}`
            }
            basis={records.highestTeamScore?.playedAt}
          />
          <EvidenceRow
            label="Largest margin"
            value={
              records.largestMargin === null
                ? 'Not recorded yet'
                : `${records.largestMargin.margin} · ${name(records.largestMargin.organizationId)}`
            }
            basis={records.largestMargin?.playedAt}
          />
          <StatusLine
            tone="neutral"
            label="Unsupported award, MVP and Hall-of-Fame categories are omitted rather than invented."
          />
        </>
      )}
    </Screen>
  );
}
