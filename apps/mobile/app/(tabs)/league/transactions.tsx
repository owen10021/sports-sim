import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { formatSimDate } from '../../../src/design/formatters';
import { tokens } from '../../../src/design/tokens';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';
import {
  DEFAULT_LEAGUE_STATE,
  leagueNavigationMemory,
  restoreLeagueState,
  saveLeagueState,
} from '../../../src/league/leagueController';
import { transactionActivityLabel } from '../../../src/league/leaguePresenter';
import { useProduct } from '../../../src/product/ProductProvider';

const PAGE = 25;

export default function TransactionsRoute() {
  const product = useProduct();
  const initial =
    restoreLeagueState(leagueNavigationMemory, 'league')?.state
      .transactionOffset ?? 0;
  const [offset, setOffset] = useState(initial);
  const history = product.transactionHistory(offset, PAGE);
  const organizationName = (id: string): string | null => {
    const name = product.directory?.organizations.find(
      (organization) => organization.organizationId === id,
    )?.name;
    return name === undefined ? null : footballDisplayName(name);
  };
  const playerName = (id: string): string | null => {
    const name = product.playerProfile(id, 'history')?.snapshot.name;
    return name === undefined ? null : footballDisplayName(name);
  };
  const changePage = (nextOffset: number) => {
    const next = Math.max(0, nextOffset);
    setOffset(next);
    const prior =
      restoreLeagueState(leagueNavigationMemory, 'league')?.state ??
      DEFAULT_LEAGUE_STATE;
    saveLeagueState(
      leagueNavigationMemory,
      'league',
      { ...prior, activeDestination: 'transactions', transactionOffset: next },
      0,
    );
  };

  return (
    <Screen>
      <LeagueShellHeader active="Transactions" />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          gap: 2,
        }}
      >
        <Txt variant="title">Transactions</Txt>
        <Txt variant="caption" tone="dim">
          {history === null
            ? 'League activity'
            : `${history.total} move${history.total === 1 ? '' : 's'} · Page ${Math.floor(offset / PAGE) + 1}`}
        </Txt>
      </View>

      {history === null || history.items.length === 0 ? (
        <Txt tone="dim">No transactions on this page.</Txt>
      ) : (
        history.items.map((transaction) => {
          const label = transactionActivityLabel(
            transaction,
            organizationName,
            playerName,
          );
          return (
            <View
              key={transaction.id}
              accessibilityLabel={`${formatSimDate(transaction.date, 'medium')}. ${label}.`}
              style={{
                paddingVertical: tokens.space.sm,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
              }}
            >
              <Txt variant="bodyStrong">{label}</Txt>
              <Txt variant="caption" tone="dim">
                {formatSimDate(transaction.date, 'medium')}
              </Txt>
            </View>
          );
        })
      )}

      <View
        style={{
          flexDirection: 'row',
          gap: tokens.space.lg,
          marginTop: tokens.space.md,
        }}
      >
        <Pressable
          accessibilityRole="button"
          disabled={offset === 0}
          onPress={() => changePage(offset - PAGE)}
          style={{
            minHeight: tokens.touch.min,
            justifyContent: 'center',
            opacity: offset === 0 ? 0.45 : 1,
          }}
        >
          <Txt tone="accent">Newer</Txt>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={history === null || offset + PAGE >= history.total}
          onPress={() => changePage(offset + PAGE)}
          style={{
            minHeight: tokens.touch.min,
            justifyContent: 'center',
            opacity:
              history === null || offset + PAGE >= history.total ? 0.45 : 1,
          }}
        >
          <Txt tone="accent">Older</Txt>
        </Pressable>
      </View>
    </Screen>
  );
}
