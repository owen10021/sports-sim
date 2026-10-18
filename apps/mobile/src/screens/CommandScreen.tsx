import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DecisionRow } from '../design/components/DecisionRow';
import { ProductNotice } from '../design/components/ProductNotice';
import { Screen } from '../design/components/Screen';
import { SectionHeader } from '../design/components/SectionHeader';
import { StatusLine } from '../design/components/StatusLine';
import { StickyActionBar } from '../design/components/StickyActionBar';
import { formatSimDate } from '../design/formatters';
import { tokens } from '../design/tokens';
import { describeContinue } from '../navigation/continueAction';
import { PACKAGE_F_PLAYABLE_FRANCHISES } from '../product/productCareerConfig';
import { useProduct } from '../product/ProductProvider';

/**
 * Command tab. Until the full command center arrives this carries the setup path (choose a
 * club, create the career) and the pinned Continue action, all through the product API.
 */
export function CommandScreen() {
  const product = useProduct();
  const router = useRouter();
  const { setup, view, boundary, error } = product;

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

  if (setup.phase === 'loading')
    return (
      <Screen title="Command" subtitle="Opening your career">
        {notice}
      </Screen>
    );

  if (setup.phase === 'franchise_required')
    return (
      <Screen title="Command" subtitle="Choose the club you will run">
        {notice}
        <SectionHeader title="Clubs" />
        {PACKAGE_F_PLAYABLE_FRANCHISES.map((franchise) => (
          <DecisionRow
            key={franchise.organizationId}
            title={franchise.displayName}
            detail="Start a new career as general manager"
            actionLabel={`Start career as ${franchise.displayName}`}
            disabled={product.busy}
            onPress={() => void product.create(franchise)}
          />
        ))}
      </Screen>
    );

  if (setup.phase === 'career_required')
    return (
      <Screen title="Command" subtitle="Your club is chosen">
        {notice}
        <SectionHeader title="Next" />
        <DecisionRow
          title="Create your career"
          detail="Set up the league and begin your first day"
          actionLabel="Create career"
          disabled={product.busy}
          onPress={() => void product.create()}
        />
      </Screen>
    );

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

  const saved =
    view !== null &&
    view.pendingCommits === 0 &&
    view.lastSaveError === null &&
    view.savedRevision === view.revision;
  const action = describeContinue(boundary);

  return (
    <Screen
      title="Command"
      subtitle={view?.simDate ? formatSimDate(view.simDate, 'long') : undefined}
      footer={
        <StickyActionBar
          label={action.label}
          context={action.context}
          unavailableReason={action.unavailableReason}
          busy={product.busy}
          onPress={() => void product.continueToBoundary()}
        />
      }
    >
      {notice}
      <SectionHeader title="Today" />
      <View style={{ paddingVertical: tokens.space.sm }}>
        <StatusLine
          tone={saved ? 'good' : 'warning'}
          label={saved ? 'Career saved' : 'Saving your latest changes'}
        />
      </View>
      {__DEV__ && (
        <>
          <SectionHeader title="Developer" />
          <DecisionRow
            title="Developer tools"
            detail="Storage and replay checks. Not part of the game."
            actionLabel="Open developer tools"
            onPress={() => router.push('/diagnostics')}
          />
        </>
      )}
    </Screen>
  );
}
