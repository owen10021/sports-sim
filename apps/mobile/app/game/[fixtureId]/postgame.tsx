import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { SectionHeader } from '../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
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
      <Screen title="Postgame" subtitle="No final game">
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
    product.directory?.organizations.find((item) => item.organizationId === id)
      ?.name ?? 'Club';
  const playerName = (id: string): string =>
    product.playerProfile(id, 'game')?.snapshot.name ?? 'Player';
  const players = postgame.fastSim.statistics.players.filter(
    (stat) =>
      stat.passAttempts > 0 ||
      stat.rushAttempts > 0 ||
      stat.targets > 0 ||
      stat.tackles > 0,
  );
  const ownProfiles = product.teamProfiles('game');

  return (
    <Screen title="Postgame" subtitle={postgame.fastSim.playedAt}>
      <SectionHeader title="Final" />
      <Txt variant="display">
        {orgName(postgame.fastSim.awayOrganizationId)}{' '}
        {postgame.fastSim.awayScore} - {postgame.fastSim.homeScore}{' '}
        {orgName(postgame.fastSim.homeOrganizationId)}
      </Txt>
      <Txt tone="dim">
        {postgame.fastSim.playCount} retained plays. Fast Sim and GameCast read
        this same game.
      </Txt>

      <SectionHeader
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

      <SectionHeader title="Player stat lines" detail={`${players.length}`} />
      {players.length === 0 ? (
        <Txt tone="dim">No player stat line is retained for this game.</Txt>
      ) : (
        players.slice(0, 14).map((stat) => (
          <Txt key={stat.playerId}>
            {playerName(stat.playerId)} · {describePlayerStatLine(stat)}
          </Txt>
        ))
      )}

      <SectionHeader title="Current team availability after the game" />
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

      <SectionHeader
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

      <SectionHeader title="Replay" />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/game/${fixtureId}/cast` as Href)}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">Watch GameCast</Txt>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace('/(tabs)/command' as Href)}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent" style={{ fontWeight: '800' }}>
          Return to Command
        </Txt>
      </Pressable>
    </Screen>
  );
}
