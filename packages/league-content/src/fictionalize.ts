import { hashCanonical } from '@sport-sim/sim-core';
import {
  hashReferenceSnapshot,
  type ReferenceSnapshotV1,
} from '@sport-sim/reference-data';
import {
  fictionalNameFor,
  normalizeDisplayName,
  similarityBasisPoints,
} from './names';
import type {
  FictionalIdentityCompileResult,
  FictionalIdentityConfig,
  FictionalNameReviewEntryV1,
  FictionalNameTier,
  LeagueContentV1,
} from './types';

const opaquePersonId = (
  referencePlayerId: string,
  identitySeedVersion: string,
): string =>
  `person-${hashCanonical(['person', identitySeedVersion, referencePlayerId]).slice(0, 12)}`;
const tierFor = (
  id: string,
  config: FictionalIdentityConfig,
): FictionalNameTier => config.nameTierByReferencePlayerId?.[id] ?? 'depth';

export const compileFictionalIdentityWithReview = (
  snapshot: ReferenceSnapshotV1,
  config: FictionalIdentityConfig,
): FictionalIdentityCompileResult => {
  const memberships = new Map(
    snapshot.memberships.map((m) => [m.playerId, m.clubId]),
  );
  const clubIds = new Map(
    [...snapshot.clubs]
      .sort((a, b) => a.slot - b.slot)
      .map((c) => [
        c.referenceClubId,
        `club-${String(c.slot).padStart(2, '0')}`,
      ]),
  );
  const used = new Set<string>();
  const review: FictionalNameReviewEntryV1[] = [];
  const people = [...snapshot.players]
    .sort((a, b) => a.referencePlayerId.localeCompare(b.referencePlayerId))
    .map((player) => {
      const tier = tierFor(player.referencePlayerId, config);
      const base = fictionalNameFor(
        player.displayName.value,
        tier,
        `${config.namePolicyVersion}:${player.referencePlayerId}`,
      );
      let displayName = base.displayName;
      let suffix = 0;
      while (
        used.has(normalizeDisplayName(displayName)) ||
        normalizeDisplayName(displayName) ===
          normalizeDisplayName(player.displayName.value)
      ) {
        suffix += 1;
        const retry = fictionalNameFor(
          player.displayName.value,
          tier,
          `${config.namePolicyVersion}:${player.referencePlayerId}:${suffix}`,
        );
        displayName = retry.displayName;
      }
      used.add(normalizeDisplayName(displayName));
      const personId = opaquePersonId(
        player.referencePlayerId,
        config.identitySeedVersion,
      );
      const similarityBp = similarityBasisPoints(
        player.displayName.value,
        displayName,
      );
      review.push({
        personId,
        referencePlayerId: player.referencePlayerId,
        referenceDisplayName: player.displayName.value,
        fictionalDisplayName: displayName,
        tier,
        strategy: base.strategy,
        similarityBp,
        requiresHumanReview: similarityBp >= 3_500,
      });
      const referenceClubId = memberships.get(player.referencePlayerId);
      return {
        personId,
        displayName,
        position: player.position.value,
        birthDate: player.dateOfBirth.value,
        clubId:
          referenceClubId === undefined
            ? null
            : (clubIds.get(referenceClubId) ?? null),
        ...(player.heightInches === undefined
          ? {}
          : { heightInches: player.heightInches.value }),
        ...(player.weightPounds === undefined
          ? {}
          : { weightPounds: player.weightPounds.value }),
      };
    });
  const clubs = [...snapshot.clubs]
    .sort((a, b) => a.slot - b.slot)
    .map((club) => ({
      clubId: clubIds.get(club.referenceClubId)!,
      slot: club.slot,
    }));
  const normalizedSnapshot = {
    ...snapshot,
    clubs: [...snapshot.clubs].sort((a, b) => a.slot - b.slot),
    players: [...snapshot.players].sort((a, b) =>
      a.referencePlayerId.localeCompare(b.referencePlayerId),
    ),
    memberships: [...snapshot.memberships].sort((a, b) =>
      a.playerId.localeCompare(b.playerId),
    ),
    contracts: [...snapshot.contracts].sort((a, b) =>
      a.referenceContractId.localeCompare(b.referenceContractId),
    ),
  };
  const body = {
    schemaVersion: 1 as const,
    compilerVersion: config.compilerVersion,
    identitySeedVersion: config.identitySeedVersion,
    namePolicyVersion: config.namePolicyVersion,
    sourceSnapshotHash: hashReferenceSnapshot(normalizedSnapshot),
    clubs,
    people,
  };
  const content: LeagueContentV1 = {
    ...body,
    contentHash: hashCanonical(body),
  };
  const entries = review.sort((a, b) => a.personId.localeCompare(b.personId));
  return {
    content,
    review: {
      entries,
      closestEchoes: [...entries].sort(
        (a, b) =>
          b.similarityBp - a.similarityBp ||
          a.personId.localeCompare(b.personId),
      ),
    },
  };
};

export const compileFictionalIdentity = (
  snapshot: ReferenceSnapshotV1,
  config: FictionalIdentityConfig,
): LeagueContentV1 =>
  compileFictionalIdentityWithReview(snapshot, config).content;
