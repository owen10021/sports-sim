import {
  SYNTHETIC_RULESET,
  SYNTHETIC_SEED,
  loadCareer,
  verifyCareerReplay,
  type ContractResult,
  type LeagueRulesetManifest,
  type WorldSeedManifest,
} from '@sport-sim/sim-core';
import type { CareerLifecycle } from '../lifecycle/careerLifecycle';

/** The ruleset and seed a saved career must verify against. Defaults to the synthetic pair. */
export interface VerifyConfig {
  readonly ruleset: LeagueRulesetManifest;
  readonly seed: WorldSeedManifest;
}

const SYNTHETIC_CONFIG: VerifyConfig = {
  ruleset: SYNTHETIC_RULESET,
  seed: SYNTHETIC_SEED,
};

export interface DiagnosticLine {
  readonly ok: boolean;
  readonly text: string;
}

/** Re-verifies the saved career from storage WITHOUT repairing anything. */
export const verifySavedCareer = async (
  life: CareerLifecycle,
  config: VerifyConfig = SYNTHETIC_CONFIG,
): Promise<DiagnosticLine> => {
  try {
    const outcome = await loadCareer(life.store, {
      ruleset: config.ruleset,
      seed: config.seed,
    });
    switch (outcome.status) {
      case 'empty':
        return { ok: true, text: 'Nothing saved yet' };
      case 'loaded':
        return {
          ok: true,
          text: `Verified: snapshot hash, ruleset/seed refs and event chain (rev ${outcome.snapshot.revision})`,
        };
      case 'recovered':
        return { ok: true, text: `Recovered: ${outcome.report.action}` };
      case 'degraded':
        return {
          ok: false,
          text: `DEGRADED: ${outcome.report.reasons.join('; ')}`,
        };
      case 'failed':
        return {
          ok: false,
          text: `FAILED: ${outcome.report.reasons.join('; ')}`,
        };
    }
  } catch (error) {
    return {
      ok: false,
      text: error instanceof Error ? error.message : String(error),
    };
  }
};

/** Replays the whole stored history through the production kernel and compares results. */
export const verifySavedReplay = async (
  life: CareerLifecycle,
  config: VerifyConfig = SYNTHETIC_CONFIG,
): Promise<DiagnosticLine> => {
  try {
    // Same emptiness test as verifySavedCareer: a store with nothing saved has no history to
    // replay. Anything else (including corruption) still goes through the replay check.
    const outcome = await loadCareer(life.store, {
      ruleset: config.ruleset,
      seed: config.seed,
    });
    if (outcome.status === 'empty') {
      return { ok: true, text: 'Nothing to replay yet' };
    }
    const result = await verifyCareerReplay(life.store, config.ruleset);
    return result.ok
      ? {
          ok: true,
          text: `Replay matches stored state (fingerprint ${result.fingerprint?.slice(0, 12)}...)`,
        }
      : { ok: false, text: `Replay MISMATCH: ${result.reasons.join('; ')}` };
  } catch (error) {
    return {
      ok: false,
      text: error instanceof Error ? error.message : String(error),
    };
  }
};

export const summarizeContract = (
  results: readonly ContractResult[],
): DiagnosticLine => {
  const failed = results.filter((r) => !r.passed);
  return failed.length === 0
    ? { ok: true, text: `PASS ${results.length}/${results.length}` }
    : {
        ok: false,
        text: `FAIL ${failed.length}/${results.length}: ${failed.map((f) => `${f.name} -> ${f.error ?? ''}`).join(' | ')}`,
      };
};
