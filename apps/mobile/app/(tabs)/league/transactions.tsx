import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { LeagueAreaNav } from '../../../src/league/LeagueAreaNav';
import {
  DEFAULT_LEAGUE_STATE,
  leagueNavigationMemory,
  restoreLeagueState,
  saveLeagueState,
} from '../../../src/league/leagueController';
import { transactionLabel } from '../../../src/league/leaguePresenter';
import { useProduct } from '../../../src/product/ProductProvider';

const PAGE = 25;

export default function TransactionsRoute() {
  const product = useProduct();
  const initial =
    restoreLeagueState(leagueNavigationMemory, 'league')?.state
      .transactionOffset ?? 0;
  const [offset, setOffset] = useState(initial);
  const history = product.transactionHistory(offset, PAGE);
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
    <Screen
      title="Transactions"
      subtitle="Newest-first chronology of recorded public transaction facts"
    >
      <LeagueAreaNav active="Transactions" />
      <SectionHeader
        title="Transaction chronology"
        detail={
          history === null ? undefined : `${history.total} recorded facts`
        }
      />
      {history === null || history.items.length === 0 ? (
        <Txt tone="dim">
          No public transaction facts are recorded on this page.
        </Txt>
      ) : (
        history.items.map((transaction) => (
          <View
            key={transaction.id}
            accessibilityLabel={`${transaction.date}. ${transactionLabel(transaction)}.`}
            style={{
              paddingVertical: tokens.space.sm,
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
            }}
          >
            <Txt style={{ fontWeight: '700' }}>
              {transactionLabel(transaction)}
            </Txt>
            <Txt tone="dim">{transaction.date}</Txt>
            <Txt tone="dim">
              {transaction.organizationIds.length} organization reference
              {transaction.organizationIds.length === 1 ? '' : 's'} ·{' '}
              {transaction.playerIds.length} player reference
              {transaction.playerIds.length === 1 ? '' : 's'}
            </Txt>
          </View>
        ))
      )}
      <View
        style={{
          flexDirection: 'row',
          gap: tokens.space.md,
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
