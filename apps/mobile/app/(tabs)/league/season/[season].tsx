import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../../src/design/components/Screen';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { Txt } from '../../../../src/design/components/Txt';
import { footballDisplayName } from '../../../../src/design/footballLanguage';
import { formatSimDate } from '../../../../src/design/formatters';
import { tokens } from '../../../../src/design/tokens';
import { LeagueDetailHeader } from '../../../../src/league/LeagueDetailHeader';
import { transactionActivityLabel } from '../../../../src/league/leaguePresenter';
import { useProduct } from '../../../../src/product/ProductProvider';

function SectionTitle({ title, detail }: { title: string; detail?: string }) {
  return (
    <View
      style={{
        paddingTop: tokens.space.md,
        paddingBottom: tokens.space.xs,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      <Txt variant="title">{title}</Txt>
      {detail ? (
        <Txt variant="caption" tone="dim">
          {detail}
        </Txt>
      ) : null}
    </View>
  );
}

export default function SeasonHistoryRoute() {
  const params = useLocalSearchParams<{ season?: string | string[] }>();
  const product = useProduct();
  const raw = Array.isArray(params.season) ? params.season[0] : params.season;
  const season = raw === undefined ? Number.NaN : Number(raw);
  const history = Number.isSafeInteger(season)
    ? product.seasonHistory(season)
    : null;
  const staffHistory = product.staffHistory();
  const organizationName = (id: string): string | null => {
    const name = product.directory?.organizations.find(
      (organization) => organization.organizationId === id,
    )?.name;
    return name === undefined ? null : footballDisplayName(name);
  };
  const playerName = (id: string): string | null => {
    const profile = product.playerProfile(id, 'history');
    return profile === null ? null : footballDisplayName(profile.snapshot.name);
  };
  const personName = (id: string): string => {
    const role = staffHistory?.roleEpisodes.find(
      (item) => item.personId === id,
    );
    return role === undefined
      ? 'Known staff member'
      : footballDisplayName(role.personName);
  };

  if (history === null) {
    return (
      <Screen title="Season History">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ History</Txt>
        </Pressable>
        <StatusLine
          tone="warning"
          label="We don't have season history for this year."
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to History"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ History</Txt>
      </Pressable>

      <LeagueDetailHeader
        title={`${history.season} Season`}
        detail="Games, moves and staff changes"
        facts={[
          { label: 'Games', value: String(history.games.length) },
          {
            label: 'Draft picks',
            value: String(history.draftSelections.length),
          },
          { label: 'Moves', value: String(history.transactions.length) },
        ]}
      />

      <SectionTitle title="Games" detail={String(history.games.length)} />
      {history.games.length === 0 ? (
        <Txt tone="dim">No games were played this season.</Txt>
      ) : (
        history.games.map((game) => (
          <View
            key={game.gameId}
            style={{
              paddingVertical: tokens.space.xs,
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
            }}
          >
            <Txt variant="bodyStrong">
              {footballDisplayName(game.awayOrganizationName)} {game.awayScore}{' '}
              · {footballDisplayName(game.homeOrganizationName)}{' '}
              {game.homeScore}
            </Txt>
            <Txt variant="caption" tone="dim">
              {formatSimDate(game.playedAt, 'short')}
            </Txt>
          </View>
        ))
      )}

      <SectionTitle
        title="Draft selections"
        detail={String(history.draftSelections.length)}
      />
      {history.draftSelections.map((selection) => (
        <View
          key={selection.selectionId}
          style={{
            paddingVertical: tokens.space.xs,
            borderBottomWidth: tokens.hairlineWidth,
            borderBottomColor: tokens.color.hairline,
          }}
        >
          <Txt variant="bodyStrong">
            {organizationName(selection.organizationId) ?? 'Unknown club'} ·{' '}
            {playerName(selection.playerId) ?? 'Unknown player'}
          </Txt>
          <Txt variant="caption" tone="dim">
            {formatSimDate(selection.selectedAt, 'short')}
          </Txt>
        </View>
      ))}

      <SectionTitle
        title="Transactions"
        detail={String(history.transactions.length)}
      />
      {history.transactions.map((transaction) => (
        <View
          key={transaction.id}
          style={{
            paddingVertical: tokens.space.xs,
            borderBottomWidth: tokens.hairlineWidth,
            borderBottomColor: tokens.color.hairline,
          }}
        >
          <Txt variant="bodyStrong">
            {transactionActivityLabel(
              transaction,
              organizationName,
              playerName,
            )}
          </Txt>
          <Txt variant="caption" tone="dim">
            {formatSimDate(transaction.date, 'short')}
          </Txt>
        </View>
      ))}

      <SectionTitle
        title="Staff changes"
        detail={String(history.staffRoleEpisodes.length)}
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
          <Txt variant="bodyStrong">
            {personName(role.personId)} · {footballDisplayName(role.title)}
          </Txt>
          <Txt variant="caption" tone="dim">
            {organizationName(role.organizationId) ?? 'Unknown club'} ·{' '}
            {formatSimDate(role.startDate, 'short')} →{' '}
            {role.endDate ? formatSimDate(role.endDate, 'short') : 'present'}
          </Txt>
        </View>
      ))}
    </Screen>
  );
}
