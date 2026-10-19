import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import {
  gamePresentationDestination,
  presentationModeLabel,
  shouldOfferGameResolution,
} from '../../../src/game/gameDayController';
import { useProduct } from '../../../src/product/ProductProvider';
import type { GameCastMode } from '../../../src/preferences/productPreferences';

const MODES: readonly GameCastMode[] = ['fast_sim', 'condensed', 'full'];

export default function GameDayRoute() {
  const params = useLocalSearchParams<{ fixtureId?: string | string[] }>();
  const fixtureId = Array.isArray(params.fixtureId)
    ? params.fixtureId[0]
    : params.fixtureId;
  const product = useProduct();
  const view = fixtureId ? product.gameDay(fixtureId) : null;
  const resolved = fixtureId ? product.postgameForFixture(fixtureId) : null;
  const mode = product.preferences?.gameCastMode ?? 'condensed';

  const goToPresentation = () => {
    if (!fixtureId) return;
    router.replace(gamePresentationDestination(fixtureId, mode) as Href);
  };

  const play = async () => {
    if (
      !fixtureId ||
      !shouldOfferGameResolution(
        view?.canResolveGame ?? false,
        resolved !== null,
      )
    )
      return;
    const result = await product.resolveDueGame(fixtureId);
    if (result !== undefined) goToPresentation();
  };

  if (!fixtureId)
    return (
      <Screen title="Game Day" subtitle="Fixture unavailable">
        <StatusLine tone="warning" label="No fixture was supplied." />
      </Screen>
    );

  if (resolved !== null)
    return (
      <Screen title="Game Day" subtitle="Final">
        <SectionHeader title="Game complete" />
        <Txt variant="display">
          {resolved.fastSim.awayScore} - {resolved.fastSim.homeScore}
        </Txt>
        <Txt tone="dim">This retained result will not be simulated again.</Txt>
        <SectionHeader title="Presentation" />
        <View accessibilityRole="radiogroup">
          {MODES.map((candidate) => {
            const selected = candidate === mode;
            return (
              <Pressable
                key={candidate}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() =>
                  void product.updatePreferences({ gameCastMode: candidate })
                }
                style={{
                  minHeight: tokens.touch.min,
                  justifyContent: 'center',
                }}
              >
                <Txt tone={selected ? 'accent' : 'text'}>
                  {selected ? '● ' : '○ '}
                  {presentationModeLabel(candidate)}
                </Txt>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={goToPresentation}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">Resume {presentationModeLabel(mode)}</Txt>
        </Pressable>
      </Screen>
    );

  if (view === null)
    return (
      <Screen title="Game Day" subtitle="Not available">
        <StatusLine
          tone="warning"
          label="This fixture is not available in the current career state."
        />
      </Screen>
    );

  return (
    <Screen
      title="Game Day"
      subtitle={`${view.opponent.awayOrganizationName} at ${view.opponent.homeOrganizationName}`}
    >
      {product.error !== null && (
        <StatusLine tone="danger" label={product.error.message} />
      )}

      <SectionHeader title="Matchup" detail={view.opponent.fixtureDate} />
      <Txt>
        {view.opponent.venue === 'home' ? 'Home' : 'Away'} vs{' '}
        {view.opponent.opponentOrganizationName}
      </Txt>

      <SectionHeader
        title="Blocking problems"
        detail={`${view.blockingProblems.length}`}
      />
      {view.blockingProblems.length === 0 ? (
        <StatusLine tone="good" label="No hard blocker prevents resolution." />
      ) : (
        view.blockingProblems.map((problem) => (
          <StatusLine key={problem.id} tone="danger" label={problem.message} />
        ))
      )}

      <SectionHeader
        title="Warnings and advice"
        detail={`${view.warnings.length}`}
      />
      {view.warnings.length === 0 ? (
        <Txt tone="dim">No current advisory warning.</Txt>
      ) : (
        view.warnings.map((warning) => (
          <StatusLine
            key={warning.id}
            tone="warning"
            label={`${warning.playerName}: ${warning.message}`}
          />
        ))
      )}

      <SectionHeader
        title="Medical context"
        detail={`${view.medicalContext.length}`}
      />
      {view.medicalContext.slice(0, 12).map((player) => (
        <Txt key={player.playerId}>
          {player.playerName} · {player.availability.replaceAll('_', ' ')}
          {player.needsClearance ? ' · clearance required' : ''}
        </Txt>
      ))}

      <SectionHeader
        title="Active designations"
        detail={`${view.designationContext.length}`}
      />
      {view.designationContext.length === 0 ? (
        <Txt tone="dim">No committed game-day designation is shown.</Txt>
      ) : (
        view.designationContext.slice(0, 16).map((designation) => (
          <Txt key={designation.designationId}>
            {designation.playerName} ·{' '}
            {designation.unitKey === null
              ? 'unit unresolved'
              : designation.unitKey.replaceAll('_', ' ')}{' '}
            ·{' '}
            {designation.roleKey === null
              ? 'role unresolved'
              : designation.roleKey.replaceAll('_', ' ')}{' '}
            · depth {designation.depthOrder}
          </Txt>
        ))
      )}

      <SectionHeader title="Game-day authority" />
      <Txt tone="dim">
        Rights:{' '}
        {view.authorityContext.rights.length === 0
          ? 'none'
          : view.authorityContext.rights.join(', ')}
      </Txt>
      {view.authorityContext.protectedConstraintIds.length > 0 && (
        <StatusLine
          tone="warning"
          label={`${view.authorityContext.protectedConstraintIds.length} protected constraint(s) are active.`}
        />
      )}

      <SectionHeader title="How do you want to experience it?" />
      <View accessibilityRole="radiogroup">
        {MODES.map((candidate) => {
          const selected = candidate === mode;
          return (
            <Pressable
              key={candidate}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() =>
                void product.updatePreferences({ gameCastMode: candidate })
              }
              style={({ pressed }) => ({
                minHeight: tokens.touch.min,
                justifyContent: 'center',
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Txt
                tone={selected ? 'accent' : 'text'}
                style={{ fontWeight: selected ? '700' : '500' }}
              >
                {selected ? '● ' : '○ '}
                {presentationModeLabel(candidate)}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      <SectionHeader title="Kickoff" />
      <Pressable
        accessibilityRole="button"
        disabled={!view.canResolveGame || product.busy}
        onPress={() => void play()}
        style={({ pressed }) => ({
          minHeight: tokens.touch.min,
          justifyContent: 'center',
          opacity:
            !view.canResolveGame || product.busy ? 0.45 : pressed ? 0.7 : 1,
        })}
      >
        <Txt tone="accent" style={{ fontWeight: '800' }}>
          {product.busy
            ? 'Resolving game…'
            : `Play Game · ${presentationModeLabel(mode)}`}
        </Txt>
      </Pressable>
    </Screen>
  );
}
