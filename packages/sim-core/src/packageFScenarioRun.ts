import { buildCommandCenterView } from './packageFCommandCenter';
import {
  buildPackageFFreeAgencyBoard,
  buildPackageFTradeWorkspace,
} from './packageFFrontOfficeView';
import { buildPackageFGameDayView } from './packageFGameDayView';
import { buildPackageFPlayerProfile } from './packageFPlayerView';
import { buildPackageFPostgameView } from './packageFPostgameView';
import { buildPackageFRosterView } from './packageFTeamView';
import {
  buildPackageFScoutingView,
  buildPackageFWarRoomView,
} from './packageFWarRoomView';
import { hashCanonical } from './hash';
import { recordId } from './ids';
import {
  PACKAGE_E_SCENARIO_RULESET,
  PACKAGE_E_STEPS,
} from './packageEScenario';
import {
  executePackageEScenario,
  type PackageEGameIdentity,
} from './packageEScenarioRun';
import {
  PACKAGE_F_FIXTURE_ID,
  PACKAGE_F_SCENARIO_ID,
  PACKAGE_F_VIEWER,
} from './packageFScenario';
import { fingerprintWorld } from './world';

export interface PackageFReadModelHashes {
  readonly commandCenter: string;
  readonly roster: string;
  readonly playerProfile: string;
  readonly tradeWorkspace: string;
  readonly freeAgencyBoard: string;
  readonly scouting: string;
  readonly warRoom: string;
  readonly gameDay: string;
  readonly postgame: string;
}

export interface PackageFPresentationIdentity {
  readonly gameId: string;
  readonly fast: {
    readonly homeScore: number;
    readonly awayScore: number;
    readonly playCount: number;
  };
  readonly full: {
    readonly playCount: number;
    readonly playIdsHash: string;
  };
  readonly condensed: {
    readonly playCount: number;
    readonly playIdsHash: string;
    readonly orderedSubsetOfFull: boolean;
  };
}

export interface PackageFScenarioResult {
  readonly scenario: typeof PACKAGE_F_SCENARIO_ID;
  readonly authoritative: {
    readonly worldId: string;
    readonly finalSimDate: string;
    readonly revision: number;
    readonly eventCount: number;
    readonly rngDraws: number;
    readonly fingerprint: string;
    readonly eventChainHead: string;
    readonly game: PackageEGameIdentity;
  };
  readonly readModelHash: string;
  readonly readModelHashes: PackageFReadModelHashes;
  readonly presentation: PackageFPresentationIdentity;
  readonly evidence: {
    readonly commandCenterRead: boolean;
    readonly rosterRead: boolean;
    readonly playerProfileRead: boolean;
    readonly frontOfficeRead: boolean;
    readonly warRoomRead: boolean;
    readonly gameDayRead: boolean;
    readonly postgameRead: boolean;
    readonly selectedPlayerId: string;
    readonly gameDayCanResolve: boolean;
    readonly pregameReadsPreservedFingerprint: boolean;
    readonly postgameReadsPreservedFingerprint: boolean;
  };
}

interface PregameEvidence {
  readonly hashes: Omit<PackageFReadModelHashes, 'postgame'>;
  readonly selectedPlayerId: string;
  readonly gameDayCanResolve: boolean;
  readonly fingerprintPreserved: boolean;
}

const isOrderedSubset = (
  subset: readonly string[],
  full: readonly string[],
): boolean => {
  let cursor = 0;
  for (const id of subset) {
    while (cursor < full.length && full[cursor] !== id) cursor += 1;
    if (cursor >= full.length) return false;
    cursor += 1;
  }
  return true;
};

const projectionHash = (name: string, value: unknown): string =>
  hashCanonical({
    domain: `sport-sim/package-f/${name}`,
    version: 1,
    value,
  });

export const runPackageFScenario = (): PackageFScenarioResult => {
  const captured: { pregame: PregameEvidence | null } = { pregame: null };

  const executed = executePackageEScenario({
    beforeStep: (index, kernel) => {
      if (PACKAGE_E_STEPS[index]?.label !== 'resolve-scheduled-game') return;

      const before = fingerprintWorld(kernel.world);
      const commandCenter = buildCommandCenterView(
        kernel.world,
        PACKAGE_F_VIEWER,
        PACKAGE_E_SCENARIO_RULESET,
      );
      const roster = buildPackageFRosterView(
        kernel.world,
        PACKAGE_F_VIEWER,
        PACKAGE_E_SCENARIO_RULESET,
      );
      const selectedPlayerId = roster.rows[0]?.playerId;
      if (selectedPlayerId === undefined)
        throw new Error(
          'Package F scenario requires at least one rostered player',
        );
      const playerProfile = buildPackageFPlayerProfile(
        kernel.world,
        PACKAGE_F_VIEWER,
        selectedPlayerId,
        { entry: 'roster' },
        PACKAGE_E_SCENARIO_RULESET,
      );
      const tradeWorkspace = buildPackageFTradeWorkspace(
        kernel.world,
        PACKAGE_F_VIEWER,
        PACKAGE_E_SCENARIO_RULESET,
        null,
      );
      const freeAgencyBoard = buildPackageFFreeAgencyBoard(
        kernel.world,
        PACKAGE_F_VIEWER,
        PACKAGE_E_SCENARIO_RULESET,
      );
      const scouting = buildPackageFScoutingView(
        kernel.world,
        PACKAGE_F_VIEWER,
      );
      const warRoom = buildPackageFWarRoomView(
        kernel.world,
        PACKAGE_F_VIEWER,
        PACKAGE_E_SCENARIO_RULESET,
      );
      const gameDay = buildPackageFGameDayView(
        kernel.world,
        PACKAGE_F_VIEWER,
        recordId(PACKAGE_F_FIXTURE_ID),
        PACKAGE_E_SCENARIO_RULESET,
      );
      const after = fingerprintWorld(kernel.world);

      captured.pregame = {
        hashes: {
          commandCenter: projectionHash('command-center', commandCenter),
          roster: projectionHash('roster', roster),
          playerProfile: projectionHash('player-profile', playerProfile),
          tradeWorkspace: projectionHash('trade-workspace', tradeWorkspace),
          freeAgencyBoard: projectionHash('free-agency-board', freeAgencyBoard),
          scouting: projectionHash('scouting', scouting),
          warRoom: projectionHash('war-room', warRoom),
          gameDay: projectionHash('game-day', gameDay),
        },
        selectedPlayerId,
        gameDayCanResolve: gameDay.canResolveGame,
        fingerprintPreserved: before === after,
      };
    },
  });

  const pregame = captured.pregame as PregameEvidence | null;
  if (pregame === null)
    throw new Error(
      'Package F scenario never reached the pregame product checkpoint',
    );

  const beforePostgame = fingerprintWorld(executed.kernel.world);
  const postgame = buildPackageFPostgameView(
    executed.kernel.world,
    PACKAGE_F_VIEWER,
    recordId(executed.result.game.id),
  );
  const afterPostgame = fingerprintWorld(executed.kernel.world);

  const readModelHashes: PackageFReadModelHashes = {
    ...pregame.hashes,
    postgame: projectionHash('postgame', postgame),
  };
  const fullPlayIds = postgame.gameCast.frames.map((frame) => frame.playId);
  const condensedPlayIds = postgame.gameCast.condensedFrames.map(
    (frame) => frame.playId,
  );

  return {
    scenario: PACKAGE_F_SCENARIO_ID,
    authoritative: {
      worldId: executed.result.worldId,
      finalSimDate: executed.result.finalSimDate,
      revision: executed.result.revision,
      eventCount: executed.result.eventCount,
      rngDraws: executed.result.rngDraws,
      fingerprint: executed.result.fingerprint,
      eventChainHead: executed.result.eventChainHead,
      game: executed.result.game,
    },
    readModelHash: hashCanonical({
      domain: 'sport-sim/package-f/read-model-set',
      version: 1,
      hashes: readModelHashes,
    }),
    readModelHashes,
    presentation: {
      gameId: executed.result.game.id,
      fast: {
        homeScore: postgame.fastSim.homeScore,
        awayScore: postgame.fastSim.awayScore,
        playCount: postgame.fastSim.playCount,
      },
      full: {
        playCount: postgame.gameCast.frames.length,
        playIdsHash: projectionHash('full-gamecast-play-ids', fullPlayIds),
      },
      condensed: {
        playCount: postgame.gameCast.condensedFrames.length,
        playIdsHash: projectionHash(
          'condensed-gamecast-play-ids',
          condensedPlayIds,
        ),
        orderedSubsetOfFull: isOrderedSubset(condensedPlayIds, fullPlayIds),
      },
    },
    evidence: {
      commandCenterRead: true,
      rosterRead: true,
      playerProfileRead: true,
      frontOfficeRead: true,
      warRoomRead: true,
      gameDayRead: true,
      postgameRead: true,
      selectedPlayerId: pregame.selectedPlayerId,
      gameDayCanResolve: pregame.gameDayCanResolve,
      pregameReadsPreservedFingerprint: pregame.fingerprintPreserved,
      postgameReadsPreservedFingerprint: beforePostgame === afterPostgame,
    },
  };
};

export const diffPackageF = (
  actual: PackageFScenarioResult,
  expected: PackageFScenarioResult,
): string[] => {
  const diffs: string[] = [];
  for (const key of [
    'scenario',
    'authoritative',
    'readModelHash',
    'readModelHashes',
    'presentation',
    'evidence',
  ] as const) {
    if (hashCanonical(actual[key]) !== hashCanonical(expected[key]))
      diffs.push(`${key} differ`);
  }
  return diffs;
};
