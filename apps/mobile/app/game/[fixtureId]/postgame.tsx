import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { WorkspacePanel } from '../../../src/design/components/WorkspacePanel';
import { Txt } from '../../../src/design/components/Txt';
import { footballDisplayName } from '../../../src/design/footballLanguage';
import { tokens } from '../../../src/design/tokens';
import { GameScoreboard } from '../../../src/game/GameScoreboard';
import {
  describeGameCastFrame,
  describePlayerStatLine,
  describeSundayProof,
} from '../../../src/game/postgamePresenter';
import { useProduct } from '../../../src/product/ProductProvider';

export default function PostgameRoute() {
  const params = useLocalSearchParams<{ fixtureId?: string | string[] }>();
  const fixtureId = Array.isArray(params.fixtureId)
    ? params.fixtureId[0]
    : params.fixtureId;
  const product = useProduct();
  const postgame = fixtureId ? product.postgameForFixture(fixtureId) : null;

  if (!fixtureId || postgame === null)
    return (
      <Screen title="Postgame">
        <StatusLine
          tone="warning"
          label="There is no retained final result for this fixture."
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

  const orgName = (id: string): string =>
    footballDisplayName(
      product.directory?.organizations.find(
        (item) => item.organizationId === id,
      )?.name ?? 'Club',
    );
  const playerName = (id: string): string =>
    footballDisplayName(
      product.playerProfile(id, 'game')?.snapshot.name ?? 'Player',
    );
  const players = postgame.fastSim.statistics.players.filter(
    (stat) =>
      stat.passAttempts > 0 ||
      stat.rushAttempts > 0 ||
      stat.targets > 0 ||
      stat.tackles > 0,
  );
  const ownProfiles = product.teamProfiles('game');

  return (
    <Screen>
      <GameScoreboard
        awayName={orgName(postgame.fastSim.awayOrganizationId)}
        homeName={orgName(postgame.fastSim.homeOrganizationId)}
        awayScore={postgame.fastSim.awayScore}
        homeScore={postgame.fastSim.homeScore}
        status="Final"
        detail={postgame.fastSim.playedAt}
      />

      <WorkspacePanel
        title="High-signal plays"
        detail={`${postgame.gameCast.condensedFrames.length}`}
      />
      {postgame.gameCast.condensedFrames.length === 0 ? (
        <Txt tone="dim">No condensed high-signal play was selected.</Txt>
      ) : (
        postgame.gameCast.condensedFrames.slice(0, 10).map((frame) => (
          <Txt key={frame.playId}>
            #{frame.sequence} · {describeGameCastFrame(frame)} ·{' '}
            {frame.awayScore}-{frame.homeScore}
          </Txt>
        ))
      )}

      <WorkspacePanel title="Player stat lines" detail={`${players.length}`} />
      {players.length === 0 ? (
        <Txt tone="dim">No player stat line is retained for this game.</Txt>
      ) : (
        players.slice(0, 14).map((stat) => (
          <Txt key={stat.playerId}>
            {playerName(stat.playerId)} · {describePlayerStatLine(stat)}
          </Txt>
        ))
      )}

      <WorkspacePanel title="Current team availability after the game" />
      {ownProfiles.length === 0 ? (
        <Txt tone="dim">No current roster availability view is available.</Txt>
      ) : (
        ownProfiles
          .filter((profile) => profile.snapshot.availability !== 'full')
          .slice(0, 10)
          .map((profile) => (
            <StatusLine
              key={profile.snapshot.playerId}
              tone={
                profile.snapshot.availability === 'out' ? 'danger' : 'warning'
              }
              label={`${profile.snapshot.name}: ${profile.snapshot.availability.replaceAll('_', ' ')}`}
            />
          ))
      )}
      {ownProfiles.length > 0 &&
        ownProfiles.every(
          (profile) => profile.snapshot.availability === 'full',
        ) && (
          <StatusLine
            tone="good"
            label="No current roster availability limitation is shown."
          />
        )}

      <WorkspacePanel
        title="Sunday Proof"
        detail={`${postgame.sundayProof.highlights.length}`}
      />
      {postgame.sundayProof.highlights.length === 0 ? (
        <Txt tone="dim">
          No strong recorded organizational causal story emerged from this game.
        </Txt>
      ) : (
        postgame.sundayProof.highlights.map((highlight) => (
          <Txt key={highlight.causalLinkId}>
            Play #{highlight.sequence} · {describeSundayProof(highlight)}
          </Txt>
        ))
      )}

      <WorkspacePanel title="Replay" />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/game/${fixtureId}/cast` as Href)}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">Watch GameCast</Txt>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace('/(tabs)/today' as Href)}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent" style={{ fontWeight: '800' }}>
          Return to Today
        </Txt>
      </Pressable>
    </Screen>
  );
}
