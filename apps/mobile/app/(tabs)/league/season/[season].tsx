import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../../src/design/components/Screen';
import { SectionHeader } from '../../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { Txt } from '../../../../src/design/components/Txt';
import { tokens } from '../../../../src/design/tokens';
import { transactionLabel } from '../../../../src/league/leaguePresenter';
import { useProduct } from '../../../../src/product/ProductProvider';

export default function SeasonHistoryRoute() {
  const params = useLocalSearchParams<{ season?: string | string[] }>();
  const product = useProduct();
  const raw = Array.isArray(params.season) ? params.season[0] : params.season;
  const season = raw === undefined ? Number.NaN : Number(raw);
  const history = Number.isSafeInteger(season)
    ? product.seasonHistory(season)
    : null;
  const staffHistory = product.staffHistory();
  const organizationName = (id: string): string =>
    product.directory?.organizations.find(
      (organization) => organization.organizationId === id,
    )?.name ?? 'Unknown club';
  const playerName = (id: string): string =>
    product.playerProfile(id, 'history')?.snapshot.name ?? 'Unknown player';
  const personName = (id: string): string =>
    staffHistory?.roleEpisodes.find((role) => role.personId === id)
      ?.personName ?? 'Known staff member';

  if (history === null) {
    return (
      <Screen title="Season History" subtitle="Recorded chronology unavailable">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ Back to History</Txt>
        </Pressable>
        <StatusLine
          tone="warning"
          label="No accepted season history can be read for this year."
        />
      </Screen>
    );
  }

  return (
    <Screen
      title={`${history.season} Season`}
      subtitle="Chronology built only from recorded league facts"
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ Back to History</Txt>
      </Pressable>
      <SectionHeader title="Games" detail={`${history.games.length}`} />
      {history.games.length === 0 ? (
        <Txt tone="dim">No games are recorded for this season.</Txt>
      ) : (
        history.games.map((game) => (
          <Txt key={game.gameId}>
            {game.playedAt} · {game.awayOrganizationName} {game.awayScore} ·{' '}
            {game.homeOrganizationName} {game.homeScore}
          </Txt>
        ))
      )}

      <SectionHeader
        title="Draft selections"
        detail={`${history.draftSelections.length}`}
      />
      {history.draftSelections.map((selection) => (
        <Txt key={selection.selectionId}>
          {selection.selectedAt} · {organizationName(selection.organizationId)}{' '}
          · {playerName(selection.playerId)}
        </Txt>
      ))}

      <SectionHeader
        title="Transactions"
        detail={`${history.transactions.length}`}
      />
      {history.transactions.map((transaction) => (
        <Txt key={transaction.id}>
          {transaction.date} · {transactionLabel(transaction)}
        </Txt>
      ))}

      <SectionHeader
        title="Staff chronology"
        detail={`${history.staffRoleEpisodes.length}`}
      />
      {history.staffRoleEpisodes.map((role) => (
        <View
          key={role.roleId}
          style={{
            paddingVertical: tokens.space.xs,
            borderBottomWidth: tokens.hairlineWidth,
            borderBottomColor: tokens.color.hairline,
          }}
        >
          <Txt style={{ fontWeight: '700' }}>
            {personName(role.personId)} · {role.title}
          </Txt>
          <Txt tone="dim">
            {organizationName(role.organizationId)} · {role.startDate} →{' '}
            {role.endDate ?? 'present'}
          </Txt>
        </View>
      ))}
    </Screen>
  );
}
