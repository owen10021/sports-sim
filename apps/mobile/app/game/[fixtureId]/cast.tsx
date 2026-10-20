import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import { useReduceMotion } from '../../../src/accessibility/useReduceMotion';
import { Screen } from '../../../src/design/components/Screen';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { WorkspacePanel } from '../../../src/design/components/WorkspacePanel';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { tokens } from '../../../src/design/tokens';
import { GameScoreboard } from '../../../src/game/GameScoreboard';
import {
  advanceGameCast,
  backgroundGameCast,
  createGameCastState,
  driveNumberForPlay,
  setGameCastSpeed,
  skipGameCast,
  toggleGameCastPlayback,
} from '../../../src/game/gameCastController';
import {
  describeGameCastFrame,
  describePlayerStatLine,
  formatDownDistance,
  formatGameClock,
} from '../../../src/game/postgamePresenter';
import { useProduct } from '../../../src/product/ProductProvider';

export default function GameCastRoute() {
  const params = useLocalSearchParams<{ fixtureId?: string | string[] }>();
  const fixtureId = Array.isArray(params.fixtureId)
    ? params.fixtureId[0]
    : params.fixtureId;
  const product = useProduct();
  const reduceMotion = useReduceMotion();
  const postgame = fixtureId ? product.postgameForFixture(fixtureId) : null;
  const mode =
    product.preferences?.gameCastMode === 'full' ? 'full' : 'condensed';
  const frames = useMemo(
    () =>
      postgame === null
        ? []
        : mode === 'full'
          ? postgame.gameCast.frames
          : postgame.gameCast.condensedFrames,
    [mode, postgame],
  );
  const [playback, setPlayback] = useState(() =>
    createGameCastState(frames.length, mode),
  );

  useEffect(() => {
    if (reduceMotion || !playback.playing || frames.length < 2) return;
    const timeout = setTimeout(
      () => setPlayback((current) => advanceGameCast(current, frames.length)),
      1400 / playback.speed,
    );
    return () => clearTimeout(timeout);
  }, [
    frames.length,
    playback.index,
    playback.playing,
    playback.speed,
    reduceMotion,
  ]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active')
        setPlayback((current) => backgroundGameCast(current));
    });
    return () => subscription.remove();
  }, []);

  if (!fixtureId || postgame === null)
    return (
      <Screen title="GameCast">
        <StatusLine
          tone="warning"
          label="This fixture has not produced a retained game yet."
        />
        {fixtureId && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace(`/game/${fixtureId}` as Href)}
            style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
          >
            <Txt tone="accent">Back to Game Day</Txt>
          </Pressable>
        )}
      </Screen>
    );

  const frame = playback.index >= 0 ? (frames[playback.index] ?? null) : null;
  const orgName = (id: string): string =>
    footballDisplayName(
      product.directory?.organizations.find(
        (item) => item.organizationId === id,
      )?.name ?? 'Club',
    );
  const playerName = (id: string | null): string | null =>
    id === null
      ? null
      : footballDisplayName(
          product.playerProfile(id, 'game')?.snapshot.name ?? 'Player',
        );
  const principals =
    frame === null
      ? []
      : [
          ['Passer', frame.principals.passerPlayerId],
          ['Ball carrier', frame.principals.ballCarrierPlayerId],
          ['Target', frame.principals.targetPlayerId],
          ['Defender', frame.principals.defenderPlayerId],
          ['Tackler', frame.principals.tacklerPlayerId],
          ['Pressure', frame.principals.pressurePlayerId],
          ['Kicker', frame.principals.kickerPlayerId],
          ['Returner', frame.principals.returnerPlayerId],
        ].flatMap(([label, id]) => {
          const playerId = id as string | null;
          const name = playerName(playerId);
          return name === null || playerId === null
            ? []
            : [{ label: label as string, name, playerId }];
        });
  const driveNumber =
    frame === null
      ? null
      : driveNumberForPlay(postgame.gameCast.frames, frame.playId);
  const principalStats = principals.flatMap((principal) => {
    const stat = postgame.fastSim.statistics.players.find(
      (candidate) => candidate.playerId === principal.playerId,
    );
    return stat === undefined ? [] : [{ ...principal, stat }];
  });

  return (
    <Screen>
      <GameScoreboard
        awayName={orgName(postgame.fastSim.awayOrganizationId)}
        homeName={orgName(postgame.fastSim.homeOrganizationId)}
        awayScore={frame?.awayScore ?? 0}
        homeScore={frame?.homeScore ?? 0}
        status={mode === 'full' ? 'Full GameCast' : 'Condensed GameCast'}
        detail={`Play ${Math.max(playback.index + 1, 0)} of ${frames.length}`}
      />

      {frame === null ? (
        <StatusLine
          tone="neutral"
          label="No retained play frames are available."
        />
      ) : (
        <>
          <WorkspacePanel title="Current play" />
          <Txt style={{ fontWeight: '800' }}>
            Q{frame.pre.period} ·{' '}
            {formatGameClock(frame.pre.clockSecondsRemaining)} ·{' '}
            {formatDownDistance(frame.pre.down, frame.pre.yardsToGo)} · yard
            line {frame.pre.yardLine}
          </Txt>
          <Txt tone="dim">
            Possession: {orgName(frame.offenseOrganizationId)}
            {driveNumber === null ? '' : ` · Drive ${driveNumber}`}
          </Txt>
          <Txt>{describeGameCastFrame(frame)}</Txt>
          <Txt tone="dim">
            {frame.offense.formationKey.replaceAll('_', ' ')} ·{' '}
            {frame.offense.conceptKey.replaceAll('_', ' ')}
          </Txt>

          <WorkspacePanel title="Principals" />
          {principals.length === 0 ? (
            <Txt tone="dim">
              No principal player is attached to this retained play fact.
            </Txt>
          ) : (
            principals.map((item) => (
              <Txt key={item.label}>
                {item.label}: {item.name}
              </Txt>
            ))
          )}

          <WorkspacePanel title="Game statistics" />
          {principalStats.length === 0 ? (
            <Txt tone="dim">
              No retained stat line is attached to the current principals.
            </Txt>
          ) : (
            principalStats.map((item) => (
              <Txt key={`stat:${item.playerId}`}>
                {item.name}: {describePlayerStatLine(item.stat)}
              </Txt>
            ))
          )}

          {frame.penalty !== null && (
            <StatusLine
              tone="warning"
              label={`Penalty: ${frame.penalty.penaltyKey.replaceAll('_', ' ')}${frame.penaltyAccepted ? ' (accepted)' : ''}`}
            />
          )}
        </>
      )}

      <WorkspacePanel title="Playback" />
      {reduceMotion && (
        <StatusLine
          tone="info"
          label="Reduce Motion is on. Plays advance only when you ask."
        />
      )}
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space.sm }}
      >
        {[0.5, 1, 2].map((speed) => (
          <Pressable
            key={speed}
            accessibilityRole="button"
            accessibilityState={{ selected: playback.speed === speed }}
            onPress={() =>
              setPlayback((current) =>
                setGameCastSpeed(current, speed as 0.5 | 1 | 2),
              )
            }
            style={{
              minHeight: tokens.touch.min,
              minWidth: tokens.touch.min,
              justifyContent: 'center',
            }}
          >
            <Txt tone={playback.speed === speed ? 'accent' : 'dim'}>
              {speed}x
            </Txt>
          </Pressable>
        ))}
      </View>
      {!reduceMotion && (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            setPlayback((current) =>
              toggleGameCastPlayback(current, frames.length),
            )
          }
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">{playback.playing ? 'Pause' : 'Play'}</Txt>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={playback.index >= frames.length - 1}
        onPress={() =>
          setPlayback((current) =>
            advanceGameCast({ ...current, playing: false }, frames.length),
          )
        }
        style={{
          minHeight: tokens.touch.min,
          justifyContent: 'center',
          opacity: playback.index >= frames.length - 1 ? 0.45 : 1,
        }}
      >
        <Txt tone="accent">Next play</Txt>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          setPlayback((current) => skipGameCast(current, frames.length))
        }
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">Skip to final</Txt>
      </Pressable>

      <WorkspacePanel title="After the final whistle" />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace(`/game/${fixtureId}/postgame` as Href)}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent" style={{ fontWeight: '800' }}>
          Open Postgame
        </Txt>
      </Pressable>
    </Screen>
  );
}
