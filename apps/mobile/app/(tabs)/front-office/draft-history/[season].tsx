import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { EvidenceRow } from '../../../../src/design/components/EvidenceRow';
import { Screen } from '../../../../src/design/components/Screen';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { WorkspaceHeader } from '../../../../src/design/components/WorkspaceHeader';
import { WorkspacePanel } from '../../../../src/design/components/WorkspacePanel';
import { Txt } from '../../../../src/design/components/Txt';
import { tokens } from '../../../../src/design/tokens';
import { useProduct } from '../../../../src/product/ProductProvider';

const humanize = (value: string): string =>
  value.replaceAll('_', ' ').replace(/\b\w/g, (char) => char.toUpperCase());

const describeValue = (value: unknown): string => {
  if (value === null) return 'Unknown';
  if (typeof value === 'string') return humanize(value);
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  if (Array.isArray(value)) return value.map(describeValue).join(', ');
  if (typeof value === 'object') {
    const parts = Object.entries(value as Record<string, unknown>)
      .slice(0, 4)
      .map(([key, item]) => `${humanize(key)}: ${describeValue(item)}`);
    return parts.length === 0 ? 'Assessment recorded' : parts.join(' · ');
  }
  return 'Assessment recorded';
};

export default function DraftHistoryRoute() {
  const params = useLocalSearchParams<{ season?: string | string[] }>();
  const product = useProduct();
  const raw = Array.isArray(params.season) ? params.season[0] : params.season;
  const season = raw === undefined ? Number.NaN : Number(raw);
  const view = Number.isSafeInteger(season)
    ? product.draftHistory(season)
    : null;
  const playerName = (playerId: string): string =>
    product.playerProfile(playerId, 'history')?.snapshot.name ??
    'Unknown player';
  const openCareer = (playerId: string) =>
    router.push(
      `/(tabs)/front-office/prospect/${playerId}?entry=history` as Href,
    );

  if (view === null) {
    return (
      <Screen title="Draft History">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ Back to War Room</Txt>
        </Pressable>
        <StatusLine
          tone="neutral"
          label="No recorded draft history is available for this season."
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <WorkspaceHeader
        area="Front Office"
        title={`${view.season} Draft`}
        detail="Draft archive"
        facts={[
          { label: 'Selections', value: String(view.selections.length) },
          { label: 'Board revs', value: String(view.boardSnapshots.length) },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ Back to War Room</Txt>
      </Pressable>

      <WorkspacePanel title="Selections" detail={`${view.selections.length}`} />
      {view.selections.length === 0 ? (
        <Txt tone="dim">No selections are recorded for this season.</Txt>
      ) : (
        view.selections.map((selection) => (
          <View
            key={selection.selectionId}
            style={{
              paddingVertical: tokens.space.sm,
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
              gap: tokens.space.xs,
            }}
          >
            <Txt style={{ fontWeight: '700' }}>
              {selection.organizationName} · {selection.playerName}
            </Txt>
            <Txt tone="dim">Selected {selection.selectedAt}</Txt>
            <Pressable
              accessibilityRole="button"
              onPress={() => openCareer(selection.playerId)}
              style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
            >
              <Txt tone="accent">Open player career context</Txt>
            </Pressable>
          </View>
        ))
      )}

      <WorkspacePanel
        title="Your board then"
        detail={`${view.boardSnapshots.length} revision${view.boardSnapshots.length === 1 ? '' : 's'}`}
      />
      {view.boardSnapshots.length === 0 ? (
        <Txt tone="dim">
          No preserved organizational board exists for this draft.
        </Txt>
      ) : (
        view.boardSnapshots.map((board) => (
          <View key={board.boardId} style={{ paddingBottom: tokens.space.lg }}>
            <Txt variant="title">
              Revision {board.revision} · {board.createdAt}
            </Txt>
            {board.tiers.map((tier) => (
              <View key={tier.tier} style={{ paddingTop: tokens.space.sm }}>
                <Txt style={{ fontWeight: '700' }}>Tier {tier.tier}</Txt>
                {tier.entries.map((entry) => (
                  <Pressable
                    key={entry.playerId}
                    accessibilityRole="button"
                    accessibilityLabel={`${playerName(entry.playerId)}, tier ${tier.tier}`}
                    onPress={() => openCareer(entry.playerId)}
                    style={{
                      minHeight: tokens.touch.min,
                      justifyContent: 'center',
                    }}
                  >
                    <EvidenceRow
                      label={playerName(entry.playerId)}
                      value={`${humanize(entry.needPriority)} need · ${entry.roleProjection ?? 'Role unresolved'}`}
                      basis={`${entry.beliefIds.length} belief ref${entry.beliefIds.length === 1 ? '' : 's'} · ${entry.noteClaimIds.length} note ref${entry.noteClaimIds.length === 1 ? '' : 's'}`}
                    />
                  </Pressable>
                ))}
              </View>
            ))}
            {board.evaluations.length > 0 && (
              <>
                <WorkspacePanel title="Recorded evaluations" />
                {board.evaluations.map((evaluation) => (
                  <EvidenceRow
                    key={evaluation.beliefId}
                    label={evaluation.authorName}
                    value={`${humanize(evaluation.assessmentType)} · ${describeValue(evaluation.assessment)}`}
                    basis={`${humanize(evaluation.confidence)} confidence · ${evaluation.formedAt}`}
                  />
                ))}
              </>
            )}
          </View>
        ))
      )}

      <StatusLine
        tone="neutral"
        label="Later career outcomes do not rewrite these old evaluations. History preserves the information and judgment available at the time."
      />
    </Screen>
  );
}
