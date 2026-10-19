// Runs the Package F product parity scenario inside the Hermes JavaScript engine.
import {
  PACKAGE_F_EXPECTED,
  diffPackageF,
  runPackageFScenario,
} from '../../packages/sim-core/src/index';

declare const print: (text: string) => void;
declare const HermesInternal:
  { getRuntimeProperties?: () => Record<string, string> } | undefined;

const result = runPackageFScenario();
const diffs = diffPackageF(result, PACKAGE_F_EXPECTED);
const properties =
  typeof HermesInternal !== 'undefined' &&
  HermesInternal !== undefined &&
  HermesInternal.getRuntimeProperties
    ? HermesInternal.getRuntimeProperties()
    : null;

print(
  JSON.stringify({
    engine: properties === null ? 'unknown (no HermesInternal)' : 'hermes',
    runtime: properties,
    match: diffs.length === 0,
    diffs,
    authoritative: result.authoritative,
    readModelHash: result.readModelHash,
    presentation: result.presentation,
  }),
);
