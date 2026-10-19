export interface ProjectionMeasurement<T> {
  readonly name: string;
  readonly durationMs: number;
  readonly result: T;
}

export interface ProjectionSampleSummary {
  readonly sampleCount: number;
  readonly medianMs: number;
  readonly p95Ms: number;
}

type Clock = () => number;

const defaultClock: Clock = () => globalThis.performance.now();

/** Dev/test instrumentation only. It wraps a pure projection and returns the exact result. */
export function measureProjection<T>(
  name: string,
  project: () => T,
  now: Clock = defaultClock,
): ProjectionMeasurement<T> {
  const startedAt = now();
  const result = project();
  const finishedAt = now();
  return {
    name,
    durationMs: Math.max(0, finishedAt - startedAt),
    result,
  };
}

export function summarizeProjectionSamples(
  samples: readonly number[],
): ProjectionSampleSummary {
  if (samples.length === 0)
    throw new RangeError('projection samples must not be empty');
  if (samples.some((sample) => !Number.isFinite(sample) || sample < 0))
    throw new RangeError(
      'projection samples must be finite non-negative milliseconds',
    );
  const sorted = [...samples].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const medianMs =
    sorted.length % 2 === 1
      ? sorted[middle]!
      : (sorted[middle - 1]! + sorted[middle]!) / 2;
  const p95Index = Math.max(0, Math.ceil(sorted.length * 0.95) - 1);
  return {
    sampleCount: sorted.length,
    medianMs,
    p95Ms: sorted[p95Index]!,
  };
}
