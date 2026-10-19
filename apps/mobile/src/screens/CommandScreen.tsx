import { Redirect, useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { DecisionRow } from '../design/components/DecisionRow';
import { ProductNotice } from '../design/components/ProductNotice';
import { Screen } from '../design/components/Screen';
import { SectionHeader } from '../design/components/SectionHeader';
import { StatusLine } from '../design/components/StatusLine';
import { StickyActionBar } from '../design/components/StickyActionBar';
import { Txt } from '../design/components/Txt';
import { formatSimDate } from '../design/formatters';
import { tokens } from '../design/tokens';
import { describeContinue } from '../navigation/continueAction';
import { teachingDepth } from '../onboarding/onboardingModel';
import { describeRecovery } from '../product/recoveryNotice';
import { useProduct } from '../product/ProductProvider';
import {
  buildBriefingModel,
  buildCommandCenterModel,
  type RowModel,
} from './commandCenterModel';

// Plain Hrefs, so the type check does not depend on the machine-specific generated routes.
const LAUNCH = '/' as unknown as Href;
const HELP = '/help' as unknown as Href;
const DIAGNOSTICS = '/diagnostics' as unknown as Href;

function Rows({ rows, empty }: { rows: readonly RowModel[]; empty: string }) {
  if (rows.length === 0)
    return (
      <View style={{ paddingVertical: tokens.space.sm }}>
        <Txt variant="footnote" tone="dim">
          {empty}
        </Txt>
      </View>
    );
  return (
    <View>
      {rows.map((row) => (
        <DecisionRow
          key={row.id}
          title={row.title}
          detail={row.detail}
          status={row.status}
          tone={row.tone}
        />
      ))}
    </View>
  );
}

/**
 * The Command tab: the first thing the GM sees each day. It reads the Command Center and
 * briefing through the product API, never the world directly. Dismissing a notice here is
 * a UI choice only; nothing on this screen changes the career except Continue.
 */
export function CommandScreen() {
  const product = useProduct();
  const router = useRouter();
  const { setup, view, boundary, error, commandCenter, briefing, directory } =
    product;

  const [recoveryDismissed, setRecoveryDismissed] = useState(false);
  const [briefingSeenAt, setBriefingSeenAt] = useState<number | null>(null);

  const center = useMemo(
    () =>
      commandCenter !== null && directory !== null
        ? buildCommandCenterModel(commandCenter, directory)
        : null,
    [commandCenter, directory],
  );
  const briefingModel = useMemo(
    () =>
      briefing !== null && directory !== null
        ? buildBriefingModel(briefing, directory)
        : null,
    [briefing, directory],
  );

  const notice = error !== null && (
    <View style={{ marginTop: tokens.space.md }}>
      <ProductNotice
        tone="danger"
        title={error.message}
        actionLabel="Dismiss"
        onAction={product.clearError}
      />
    </View>
  );

  if (setup.phase === 'franchise_required' || setup.phase === 'career_required')
    return <Redirect href={LAUNCH} />;

  if (setup.phase === 'repair')
    return (
      <Screen title="Command" subtitle="Something needs attention">
        <View style={{ marginTop: tokens.space.md, gap: tokens.space.md }}>
          <ProductNotice
            tone="danger"
            title="Your career could not be opened"
            message={setup.reason}
            actionLabel="Try again"
            onAction={() => void product.reload()}
          />
          {notice}
        </View>
      </Screen>
    );

  if (setup.phase === 'loading' || view === null || center === null)
    return (
      <Screen title="Command" subtitle="Opening your career">
        {notice}
      </Screen>
    );

  const saved =
    view.pendingCommits === 0 &&
    view.lastSaveError === null &&
    view.savedRevision === view.revision;
  const action = describeContinue(boundary);
  const recovery = recoveryDismissed ? null : describeRecovery(view.recovery);
  const showBriefing =
    briefingModel !== null && briefingSeenAt !== product.resumeToken;

  const preferences = product.preferences;
  const firstDay =
    preferences !== null &&
    !preferences.onboardingComplete &&
    teachingDepth(preferences.guidanceMode, 'core', 0) !== 'none';
  const fullFirstDay =
    preferences !== null &&
    teachingDepth(preferences.guidanceMode, 'core', 0) === 'full';
  const dueFixtureId =
    boundary?.kind === 'fixture' && boundary.maxAdvanceDays === 0
      ? (boundary.blockingIds[0] ?? null)
      : null;

  return (
    <Screen
      title="Command"
      subtitle={view.simDate ? formatSimDate(view.simDate, 'long') : undefined}
      footer={
        <StickyActionBar
          label={action.label}
          context={action.context}
          unavailableReason={action.unavailableReason}
          busy={product.busy}
          onPress={() => {
            setBriefingSeenAt(product.resumeToken);
            void product.continue();
          }}
        />
      }
    >
      {notice}

      {recovery !== null && (
        <View style={{ marginTop: tokens.space.md, gap: tokens.space.xs }}>
          <ProductNotice
            tone={recovery.tone}
            title={recovery.title}
            message={recovery.message}
            actionLabel="Dismiss"
            onAction={() => setRecoveryDismissed(true)}
          />
          <Txt variant="caption" tone="dim">
            {recovery.detail}
          </Txt>
        </View>
      )}

      {firstDay && (
        <View style={{ marginTop: tokens.space.md }}>
          <ProductNotice
            tone="info"
            title="Your first day"
            message={
              fullFirstDay
                ? 'This is your Command Center. Needs you lists the decisions that are waiting. Continue moves time forward and always stops before something needs you, so nothing is missed. The GM Academy below explains anything you want to know more about.'
                : 'Needs you lists what is waiting. Continue stops before anything that needs you.'
            }
            actionLabel="Got it"
            onAction={() =>
              void product.updatePreferences({ onboardingComplete: true })
            }
          />
        </View>
      )}

      {showBriefing && !firstDay && (
        <View style={{ marginTop: tokens.space.md }}>
          <SectionHeader title={briefingModel.title} />
          {briefingModel.rows.map((row) => (
            <DecisionRow key={row.label} title={row.value} detail={row.label} />
          ))}
          <View style={{ alignItems: 'flex-start' }}>
            <ProductNotice
              tone="info"
              title="No time has passed"
              message="The league only moves when you press Continue."
              actionLabel="Hide this summary"
              onAction={() => setBriefingSeenAt(product.resumeToken)}
            />
          </View>
        </View>
      )}

      <SectionHeader title="Needs you" />
      {dueFixtureId !== null && (
        <DecisionRow
          title="Game day is here"
          detail="Review blockers and advice, choose how to watch, then resolve the one authoritative game."
          status="Ready"
          tone="info"
          actionLabel="Open Game Day"
          onPress={() => router.push(`/game/${dueFixtureId}` as Href)}
        />
      )}
      {center.calm && center.calmMessage !== null && dueFixtureId === null ? (
        <View style={{ paddingVertical: tokens.space.sm }}>
          <StatusLine tone="good" label={center.calmMessage} />
        </View>
      ) : (
        <Rows
          rows={center.needsYou}
          empty={
            dueFixtureId === null
              ? 'Nothing is waiting on you.'
              : 'No other decision is waiting.'
          }
        />
      )}

      <SectionHeader title="What changed" />
      <Rows rows={center.whatChanged} empty="Nothing new yet." />

      <SectionHeader title="What's next" />
      <Rows rows={center.whatsNext} empty="Nothing is scheduled yet." />

      <SectionHeader title="Around the league" />
      <Rows rows={center.aroundLeague} empty="No league games played yet." />

      <SectionHeader title="Help and status" />
      <DecisionRow
        title="GM Academy"
        detail="What things mean, why they matter and how they are determined."
        actionLabel="Open GM Academy"
        onPress={() => router.push(HELP)}
      />
      <View style={{ paddingVertical: tokens.space.sm }}>
        <StatusLine
          tone={saved ? 'good' : 'warning'}
          label={saved ? 'Career saved' : 'Saving your latest changes'}
        />
      </View>
      {__DEV__ && (
        <DecisionRow
          title="Developer tools"
          detail="Storage and replay checks. Not part of the game."
          actionLabel="Open developer tools"
          onPress={() => router.push(DIAGNOSTICS)}
        />
      )}
    </Screen>
  );
}
