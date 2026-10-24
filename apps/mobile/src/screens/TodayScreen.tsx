import { Redirect, useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { FranchiseHero } from '../design/components/FranchiseHero';
import { ProductNotice } from '../design/components/ProductNotice';
import { Screen } from '../design/components/Screen';
import { StickyActionBar } from '../design/components/StickyActionBar';
import { Txt } from '../design/components/Txt';
import { tokens } from '../design/tokens';
import { clubIdentityForOrganization } from '../identity/clubIdentity';
import { describeContinue } from '../navigation/continueAction';
import { describeRecovery } from '../product/recoveryNotice';
import { useProduct } from '../product/ProductProvider';
import { FrontOfficeQuickActions } from './FrontOfficeQuickActions';
import { LeagueWire } from './LeagueWire';
import { ScheduleStrip } from './ScheduleStrip';
import { SituationCard } from './SituationCard';
import { buildTodayFranchiseFacts, buildTodayModel } from './todayModel';

const LAUNCH = '/' as unknown as Href;
const HELP = '/help' as unknown as Href;
const DIAGNOSTICS = '/diagnostics' as unknown as Href;

const formatCapSpace = (value: number | null): string => {
  if (value === null) return '—';
  const sign = value < 0 ? '-' : '';
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000) {
    const millions = absolute / 1_000_000;
    return `${sign}$${millions >= 100 ? millions.toFixed(0) : millions.toFixed(1)}M`;
  }
  if (absolute >= 1_000) return `${sign}$${Math.round(absolute / 1_000)}K`;
  return `${sign}$${absolute}`;
};

function ModuleTitle({ children }: { readonly children: string }) {
  return (
    <Txt
      variant="bodyStrong"
      style={{ marginTop: tokens.space.lg, marginBottom: tokens.space.xs }}
    >
      {children}
    </Txt>
  );
}

/** Reference-led franchise hub: identity, the thing that matters, football operations, schedule, league. */
export function TodayScreen() {
  const product = useProduct();
  const router = useRouter();
  const [recoveryDismissed, setRecoveryDismissed] = useState(false);
  const {
    setup,
    view,
    preferences,
    boundary,
    commandCenter,
    briefing,
    directory,
    roster,
  } = product;

  const dueFixtureId =
    boundary?.kind === 'fixture' && boundary.maxAdvanceDays === 0
      ? (boundary.blockingIds[0] ?? null)
      : null;
  const dueGame = dueFixtureId === null ? null : product.gameDay(dueFixtureId);

  const model = useMemo(() => {
    if (
      commandCenter === null ||
      briefing === null ||
      directory === null ||
      roster === null ||
      preferences === null
    )
      return null;
    return buildTodayModel(commandCenter, briefing, directory, roster, {
      organizationId: preferences.organizationId,
      dueFixtureId,
      dueOpponentOrganizationId: dueGame?.opponent.opponentOrganizationId,
      dueHome: dueGame?.opponent.venue === 'home',
    });
  }, [
    commandCenter,
    briefing,
    directory,
    roster,
    preferences,
    dueFixtureId,
    dueGame,
  ]);

  if (setup.phase === 'franchise_required' || setup.phase === 'career_required')
    return <Redirect href={LAUNCH} />;

  if (setup.phase === 'repair')
    return (
      <Screen title="Career unavailable">
        <View style={{ marginTop: tokens.space.md }}>
          <ProductNotice
            tone="danger"
            title="Career could not be opened"
            message={setup.reason}
            actionLabel="Try again"
            onAction={() => void product.reload()}
          />
        </View>
      </Screen>
    );

  if (
    setup.phase === 'loading' ||
    view === null ||
    view.simDate === null ||
    preferences === null ||
    model === null
  )
    return <Screen title="Opening your career">{null}</Screen>;

  const season = Number(view.simDate.slice(0, 4));
  const seasonHistory = product.seasonHistory(season);
  const tradeWorkspace = product.tradeWorkspace(null);
  const franchiseFacts =
    seasonHistory === null || tradeWorkspace === null
      ? null
      : buildTodayFranchiseFacts(
          seasonHistory,
          tradeWorkspace,
          preferences.organizationId,
          season,
        );

  const clubIdentity = clubIdentityForOrganization(preferences.organizationId);
  const action = describeContinue(boundary);
  const recovery = recoveryDismissed ? null : describeRecovery(view.recovery);
  const openPrimary =
    model.primarySituation.route === undefined
      ? undefined
      : () => router.push(model.primarySituation.route as Href);

  return (
    <Screen
      footer={
        <StickyActionBar
          label={action.label}
          context={action.context}
          unavailableReason={action.unavailableReason}
          busy={product.busy}
          onPress={() => void product.continue()}
        />
      }
    >
      <FranchiseHero
        clubName={model.masthead.clubName}
        identity={clubIdentity ?? undefined}
        detail={model.masthead.date}
        compact
        facts={[
          { label: 'Record', value: franchiseFacts?.record ?? '—' },
          {
            label: 'Cap space',
            value: formatCapSpace(franchiseFacts?.capSpace ?? null),
          },
          {
            label: 'Picks',
            value:
              franchiseFacts === null
                ? '—'
                : String(franchiseFacts.availablePicks),
          },
        ]}
      />

      {product.error !== null && (
        <View style={{ marginTop: tokens.space.sm }}>
          <ProductNotice
            tone="danger"
            title={product.error.message}
            actionLabel="Dismiss"
            onAction={product.clearError}
          />
        </View>
      )}

      {recovery !== null && (
        <View style={{ marginTop: tokens.space.sm }}>
          <ProductNotice
            tone={recovery.tone}
            title={recovery.title}
            message={recovery.message}
            actionLabel="Dismiss"
            onAction={() => setRecoveryDismissed(true)}
          />
        </View>
      )}

      <View style={{ marginTop: tokens.space.lg, gap: tokens.space.xxs }}>
        <Txt variant="overline" tone="accent">
          TODAY
        </Txt>
        <SituationCard
          row={model.primarySituation}
          onPress={openPrimary}
          compact={model.quietState}
        />
      </View>

      <ModuleTitle>{model.scheduleHeading}</ModuleTitle>
      <ScheduleStrip rows={model.onDeck} />

      <ModuleTitle>Football operations</ModuleTitle>
      <FrontOfficeQuickActions rosterCount={model.masthead.rosterCount} />

      <ModuleTitle>Around the league</ModuleTitle>
      <LeagueWire
        rows={model.leaguePulse}
        identityRows={commandCenter!.aroundLeague.map((entry) => ({
          id: entry.id,
          homeOrganizationId: entry.homeOrganizationId,
          awayOrganizationId: entry.awayOrganizationId,
        }))}
      />

      <View
        style={{
          flexDirection: 'row',
          gap: tokens.space.md,
          marginTop: tokens.space.lg,
        }}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(HELP)}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt variant="caption" tone="dim">
            GM Academy
          </Txt>
        </Pressable>
        {__DEV__ && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(DIAGNOSTICS)}
            style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
          >
            <Txt variant="caption" tone="dim">
              Developer tools
            </Txt>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}
