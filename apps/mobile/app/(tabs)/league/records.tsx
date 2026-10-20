import { View } from 'react-native';
import { EvidenceRow } from '../../../src/design/components/EvidenceRow';
import { Screen } from '../../../src/design/components/Screen';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { tokens } from '../../../src/design/tokens';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';
import { useProduct } from '../../../src/product/ProductProvider';

export default function RecordsRoute() {
  const product = useProduct();
  const records = product.recordsView();
  const name = (id: string): string =>
    footballDisplayName(
      product.directory?.organizations.find(
        (organization) => organization.organizationId === id,
      )?.name ?? 'Unknown club',
    );
  const games = records?.gamesRecorded ?? 0;

  return (
    <Screen>
      <LeagueShellHeader active="Records" />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">Records</Txt>
        <Txt variant="caption" tone="dim">
          {games} game{games === 1 ? '' : 's'} recorded
        </Txt>
      </View>

      {records === null || records.gamesRecorded === 0 ? (
        <View style={{ paddingVertical: tokens.space.md }}>
          <Txt tone="dim">Records will appear after games are played.</Txt>
        </View>
      ) : (
        <>
          <EvidenceRow
            label="Highest team score"
            value={
              records.highestTeamScore === null
                ? '—'
                : `${records.highestTeamScore.points} · ${name(records.highestTeamScore.organizationId)}`
            }
            basis={records.highestTeamScore?.playedAt}
          />
          <EvidenceRow
            label="Largest margin"
            value={
              records.largestMargin === null
                ? '—'
                : `${records.largestMargin.margin} · ${name(records.largestMargin.organizationId)}`
            }
            basis={records.largestMargin?.playedAt}
          />
        </>
      )}
    </Screen>
  );
}
