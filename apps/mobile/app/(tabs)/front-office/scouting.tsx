import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { WorkspaceHeader } from '../../../src/design/components/WorkspaceHeader';
import { WorkspacePanel } from '../../../src/design/components/WorkspacePanel';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { FrontOfficeAreaNav } from '../../../src/frontOffice/FrontOfficeAreaNav';
import { useProduct } from '../../../src/product/ProductProvider';

const humanize = (value: string): string =>
  value.replaceAll('_', ' ').replace(/\b\w/g, (char) => char.toUpperCase());

export default function ScoutingRoute() {
  const product = useProduct();
  const view = product.scoutingView();
  const prospectName = (playerId: string): string =>
    product.playerProfile(playerId, 'draft')?.snapshot.name ??
    'Unknown prospect';
  const openProspect = (playerId: string) =>
    router.push(`/(tabs)/front-office/prospect/${playerId}` as Href);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: tokens.color.base }}
      edges={['top']}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          paddingBottom: tokens.space.xxl,
        }}
      >
        <WorkspaceHeader
          area="Front Office"
          title="Scouting"
          detail="College scouting desk"
          facts={[
            {
              label: 'Open',
              value: String(
                view?.questions.filter((question) => question.status === 'open')
                  .length ?? 0,
              ),
            },
            {
              label: 'Assignments',
              value: String(view?.assignments.length ?? 0),
            },
            { label: 'Reports', value: String(view?.reports.length ?? 0) },
            { label: 'Boards', value: String(view?.boards.length ?? 0) },
          ]}
        />
        <FrontOfficeAreaNav active="Scouting" />
        {product.error !== null && (
          <StatusLine tone="warning" label={product.error.message} />
        )}
        {view === null ? (
          <StatusLine
            tone="neutral"
            label="Scouting is unavailable until the career is ready."
          />
        ) : (
          <>
            <WorkspacePanel
              title="Open questions"
              detail={`${view.questions.filter((question) => question.status === 'open').length}`}
            />
            {view.questions.filter((question) => question.status === 'open')
              .length === 0 ? (
              <Txt tone="dim">No open scouting questions.</Txt>
            ) : (
              view.questions
                .filter((question) => question.status === 'open')
                .map((question) => (
                  <View
                    key={question.id}
                    style={{
                      paddingVertical: tokens.space.sm,
                      borderBottomWidth: tokens.hairlineWidth,
                      borderBottomColor: tokens.color.hairline,
                      gap: tokens.space.xs,
                    }}
                  >
                    <Txt style={{ fontWeight: '700' }}>
                      {prospectName(question.playerId)}
                    </Txt>
                    <Txt>{humanize(question.questionKey)}</Txt>
                    <Txt tone="dim">
                      {question.dimensions.map(humanize).join(' · ')} ·{' '}
                      {humanize(question.decisionContext.kind)}
                    </Txt>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => openProspect(question.playerId)}
                      style={{
                        minHeight: tokens.touch.min,
                        justifyContent: 'center',
                      }}
                    >
                      <Txt tone="accent">Open prospect</Txt>
                    </Pressable>
                  </View>
                ))
            )}

            <WorkspacePanel
              title="Assignments"
              detail={`${view.assignments.length}`}
            />
            {view.assignments.length === 0 ? (
              <Txt tone="dim">No scouting assignments are recorded.</Txt>
            ) : (
              view.assignments.map((assignment) => (
                <View
                  key={assignment.id}
                  style={{
                    paddingVertical: tokens.space.sm,
                    borderBottomWidth: tokens.hairlineWidth,
                    borderBottomColor: tokens.color.hairline,
                    gap: tokens.space.xs,
                  }}
                >
                  <Txt style={{ fontWeight: '700' }}>
                    {prospectName(assignment.playerId)}
                  </Txt>
                  <Txt tone="dim">
                    {humanize(assignment.status)} · due {assignment.dueAt} ·{' '}
                    {assignment.evidenceClaimIds.length} evidence item
                    {assignment.evidenceClaimIds.length === 1 ? '' : 's'}{' '}
                    assigned
                  </Txt>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openProspect(assignment.playerId)}
                    style={{
                      minHeight: tokens.touch.min,
                      justifyContent: 'center',
                    }}
                  >
                    <Txt tone="accent">Review prospect</Txt>
                  </Pressable>
                </View>
              ))
            )}

            <WorkspacePanel title="Reports" detail={`${view.reports.length}`} />
            {view.reports.length === 0 ? (
              <Txt tone="dim">No completed scouting reports yet.</Txt>
            ) : (
              view.reports
                .slice()
                .reverse()
                .slice(0, 20)
                .map((report) => (
                  <View
                    key={report.id}
                    style={{
                      paddingVertical: tokens.space.sm,
                      borderBottomWidth: tokens.hairlineWidth,
                      borderBottomColor: tokens.color.hairline,
                      gap: tokens.space.xs,
                    }}
                  >
                    <Txt style={{ fontWeight: '700' }}>
                      {prospectName(report.playerId)}
                    </Txt>
                    <Txt tone="dim">
                      {report.evidenceClaimIds.length} evidence item
                      {report.evidenceClaimIds.length === 1 ? '' : 's'} · formed{' '}
                      {report.formedAt}
                    </Txt>
                    {report.unresolvedQuestionKeys.length > 0 && (
                      <Txt tone="warning">
                        Still unresolved:{' '}
                        {report.unresolvedQuestionKeys.map(humanize).join(', ')}
                      </Txt>
                    )}
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => openProspect(report.playerId)}
                      style={{
                        minHeight: tokens.touch.min,
                        justifyContent: 'center',
                      }}
                    >
                      <Txt tone="accent">Review report in prospect context</Txt>
                    </Pressable>
                  </View>
                ))
            )}

            <WorkspacePanel
              title="Draft boards"
              detail={`${view.boards.length} revision${view.boards.length === 1 ? '' : 's'}`}
            />
            <StatusLine
              tone="neutral"
              label="Scouting work is staff bandwidth and evidence, not a repeat-to-reveal minigame."
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(tabs)/front-office/draft' as Href)}
              style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
            >
              <Txt tone="accent">Open Draft War Room</Txt>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
