/**
 * Static boundary rules for route files under apps/mobile/app. Routes may only talk to the
 * product through the React product API, never to authority, hidden truth or persistence.
 */

export interface BoundaryViolation {
  readonly rule: string;
  readonly detail: string;
}

export interface ImportRef {
  readonly specifier: string;
  readonly names: readonly string[];
}

const IMPORT_RE =
  /import\s+(?:type\s+)?(?:([\w$]+)\s*,?\s*)?(?:\*\s+as\s+([\w$]+)|\{([^}]*)\})?\s*from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]/g;

const stripComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

export const parseImports = (source: string): ImportRef[] => {
  const refs: ImportRef[] = [];
  const text = stripComments(source);
  for (const match of text.matchAll(IMPORT_RE)) {
    const names = [
      match[1],
      match[2],
      ...(match[3] ?? '').split(',').map(
        (part) =>
          part
            .trim()
            .replace(/^type\s+/, '')
            .split(/\s+as\s+/)[0],
      ),
    ].filter((n): n is string => n !== undefined && n.length > 0);
    refs.push({ specifier: match[4] ?? match[5] ?? '', names });
  }
  return refs;
};

const FORBIDDEN_NAMES = new Set([
  'WorldKernel',
  'FootballWorld',
  'createWorld',
  'loadCareer',
  'sealSnapshot',
  'verifyCareerReplay',
  'CareerLifecycle',
  'ProductSession',
]);
const FORBIDDEN_NAME_PATTERN = /latent|healing|hiddenTruth|trueOvr|truth/i;
const FORBIDDEN_SPECIFIER_PATTERN = /latent|healing|hiddenTruth/i;
const FORBIDDEN_SPECIFIER_PARTS = [
  'lifecycle/careerLifecycle',
  'product/ProductSession',
  'lifecycle/CareerProvider',
];

/** Developer diagnostics may still reach persistence and the golden runners, for now. */
const PERSISTENCE_ALLOWED_ROUTES = new Set(['diagnostics.tsx']);

export const checkRouteSource = (
  routeFile: string,
  source: string,
): BoundaryViolation[] => {
  const violations: BoundaryViolation[] = [];
  const add = (rule: string, detail: string) =>
    violations.push({ rule, detail: `${routeFile}: ${detail}` });
  const code = stripComments(source);

  for (const ref of parseImports(source)) {
    const { specifier } = ref;
    if (/^@sport-sim\/sim-core\/.+/.test(specifier))
      add('no-deep-sim-core', `deep import ${specifier}`);
    if (FORBIDDEN_SPECIFIER_PATTERN.test(specifier))
      add('no-hidden-truth-module', `imports ${specifier}`);
    FORBIDDEN_SPECIFIER_PARTS.forEach((part) => {
      if (specifier.includes(part))
        add('no-authority-module', `imports ${specifier}`);
    });
    if (
      /(^|\/)persistence\//.test(specifier) &&
      !PERSISTENCE_ALLOWED_ROUTES.has(routeFile)
    )
      add('no-persistence', `imports ${specifier}`);
    ref.names.forEach((name) => {
      if (FORBIDDEN_NAMES.has(name))
        add('no-authority-name', `imports ${name} from ${specifier}`);
      if (FORBIDDEN_NAME_PATTERN.test(name))
        add('no-hidden-truth-name', `imports ${name} from ${specifier}`);
    });
  }
  // A property that merely happens to be called `kernel` (diagnostic result lines) is fine;
  // reaching the WorldKernel through a lifecycle, or into world/chain state, is not.
  if (
    /\b(?:lifecycle|life|careerLifecycle)\s*[?!]?\.\s*kernel\b/.test(code) ||
    /\.kernel\s*[?!]?\.\s*(?:world|execute|chainHead|eventCount|knownCommandIds)\b/.test(
      code,
    )
  )
    add('no-kernel-access', 'reaches the WorldKernel');
  if (/\.execute\s*\(/.test(code)) add('no-kernel-mutation', 'calls .execute(');
  if (/\bnew\s+(WorldKernel|CareerLifecycle|ProductSession)\b/.test(code))
    add('no-authority-construction', 'constructs an authority object');
  return violations;
};
