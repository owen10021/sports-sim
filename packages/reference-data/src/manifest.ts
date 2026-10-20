import {
  PRESEASON_REFERENCE_CUTOFF,
  type ReferenceSourceKind,
  type ReferenceSourceManifestEntryV1,
  type ReferenceSourceManifestV1,
} from './types';

const SOURCE_KINDS: readonly ReferenceSourceKind[] = [
  'official_league',
  'official_club',
  'contract_reference',
  'stat_reference',
  'other',
];

const asRecord = (value: unknown, path: string): Record<string, unknown> => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${path} must be an object`);
  }
  return value as Record<string, unknown>;
};

const asString = (value: unknown, path: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${path} must be a non-empty string`);
  }
  return value;
};

const asInstant = (value: unknown, path: string): string => {
  const text = asString(value, path);
  if (!Number.isFinite(Date.parse(text))) {
    throw new TypeError(`${path} must be an ISO instant with timezone`);
  }
  return text;
};

const atOrBeforeCutoff = (instant: string, path: string): string => {
  if (Date.parse(instant) > Date.parse(PRESEASON_REFERENCE_CUTOFF)) {
    throw new TypeError(`${path} is after the preseason snapshot cutoff`);
  }
  return instant;
};

const parseSource = (
  value: unknown,
  index: number,
): ReferenceSourceManifestEntryV1 => {
  const path = `sourceManifest.sources[${index}]`;
  const row = asRecord(value, path);
  const kind = asString(row.kind, `${path}.kind`);
  if (!SOURCE_KINDS.includes(kind as ReferenceSourceKind)) {
    throw new TypeError(`${path}.kind is not supported`);
  }

  return {
    sourceId: asString(row.sourceId, `${path}.sourceId`),
    kind: kind as ReferenceSourceKind,
    locator: asString(row.locator, `${path}.locator`),
    retrievedAt: asInstant(row.retrievedAt, `${path}.retrievedAt`),
    effectiveAt: atOrBeforeCutoff(
      asInstant(row.effectiveAt, `${path}.effectiveAt`),
      `${path}.effectiveAt`,
    ),
  };
};

export const parseReferenceSourceManifestV1 = (
  value: unknown,
): ReferenceSourceManifestV1 => {
  const row = asRecord(value, 'sourceManifest');
  if (row.version !== 1)
    throw new TypeError('sourceManifest.version must be 1');
  if (!Array.isArray(row.sources) || row.sources.length === 0) {
    throw new TypeError(
      'sourceManifest.sources must contain provenance sources',
    );
  }

  const sources = row.sources.map(parseSource);
  const ids = new Set<string>();
  for (const source of sources) {
    if (ids.has(source.sourceId)) {
      throw new TypeError(`duplicate source id: ${source.sourceId}`);
    }
    ids.add(source.sourceId);
  }

  return { version: 1, sources };
};

export const referenceSourceIds = (
  manifest: ReferenceSourceManifestV1,
): ReadonlySet<string> =>
  new Set(manifest.sources.map((source) => source.sourceId));
