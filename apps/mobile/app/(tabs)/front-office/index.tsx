import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { FrontOfficeAreaNav } from '../../../src/frontOffice/FrontOfficeAreaNav';
import { money } from '../../../src/frontOffice/frontOfficePresenter';
import { useProduct } from '../../../src/product/ProductProvider';

function Destination({
  title,
  detail,
  href,
}: {
  title: string;
  detail: string;
  href: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={() => router.push(href as Href)}
      style={({ pressed }) => ({
        minHeight: 64,
        justifyContent: 'center',
        paddingVertical: tokens.space.sm,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Txt variant="title">{title}</Txt>
      <Txt tone="dim">{detail}</Txt>
    </Pressable>
  );
}

export default function FrontOfficeRoute() {
  const product = useProduct();
  const trade = product.tradeWorkspace(null);
  const freeAgency = product.freeAgencyBoard();
  const scouting = product.scoutingView();
  const warRoom = product.warRoom();
  const cap = trade?.own.capBySeason[0] ?? null;
  const activeOffers =
    freeAgency?.ownOffers.filter((offer) =>
      ['communicated', 'countered', 'accepted_pending_commit'].includes(
        offer.status,
      ),
    ).length ?? 0;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: tokens.color.base }}
      edges={['top']}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          paddingBottom: tokens.space.xxl,
        }}
      >
        <View style={{ gap: tokens.space.xs, paddingTop: tokens.space.sm }}>
          <Txt variant="display" accessibilityRole="header">
            Front Office
          </Txt>
          <Txt tone="dim">Build the roster without an oracle.</Txt>
        </View>
        <FrontOfficeAreaNav active="Overview" />

        {trade === null ? (
          <StatusLine
            tone="neutral"
            label="Front office becomes available when career setup is ready."
          />
        ) : (
          <>
            <SectionHeader title="Organization" detail={trade.meta.asOf} />
            <View style={{ gap: tokens.space.xs }}>
              <Txt>
                Active roster: {trade.own.capacity.active.count}/
                {trade.own.capacity.active.limit}
              </Txt>
              {cap !== null && <Txt>Current cap space: {money(cap.space)}</Txt>}
              <Txt>
                Draft picks owned:{' '}
                {
                  trade.own.picks.filter((pick) => pick.status === 'available')
                    .length
                }
              </Txt>
              <Txt>Live contract offers: {activeOffers}</Txt>
              <Txt>
                Open scouting questions:{' '}
                {scouting?.questions.filter(
                  (question) => question.status === 'open',
                ).length ?? 0}
              </Txt>
              <Txt>
                Draft board:{' '}
                {warRoom?.currentBoardRevisionId === null || warRoom === null
                  ? 'No current revision'
                  : `${warRoom.boardTiers.length} tiers`}
              </Txt>
            </View>
          </>
        )}

        <SectionHeader title="Workspaces" />
        <Destination
          title="Scouting"
          detail="Set the questions, review assignments, and live with incomplete information."
          href="/(tabs)/front-office/scouting"
        />
        <Destination
          title="Draft War Room"
          detail="Keep the clock, board, staff disagreement, roster context and capital together."
          href="/(tabs)/front-office/draft"
        />
        <Destination
          title="Trade Center"
          detail="Build two-sided packages, compare impact, and use real market communication."
          href="/(tabs)/front-office/trade"
        />
        <Destination
          title="Contracts"
          detail="Triage routine business quickly; inspect structure and cap impact one tap away."
          href="/(tabs)/front-office/contracts"
        />
        <Destination
          title="Free Agency"
          detail="Manage live targets, fallback groups, reservations and communicated state."
          href="/(tabs)/front-office/free-agency"
        />
        <Destination
          title="Staff"
          detail="See current roles, attributed beliefs, relationship dimensions and staff history."
          href="/(tabs)/front-office/staff"
        />
        <Destination
          title="Organization Map"
          detail="See who can propose, advise, approve, veto, execute and communicate in each decision area."
          href="/(tabs)/front-office/organization"
        />
        <Destination
          title="Roster Moves"
          detail="See release and status consequences before anything destructive is submitted."
          href="/(tabs)/front-office/roster-moves"
        />
      </ScrollView>
    </SafeAreaView>
  );
}
