# Legacy fixtures (immutable)

`package-a-world-v1-snapshot.json` is a genuine Package A career (world model v1: the
`FootballWorld` has no `worldModelVersion` field): the genesis snapshot plus the three
committed commits of the `package-a-golden-v1` scenario, with the Package A expected
golden values embedded.

- Generated from Package A code at commit `078ad505f7f31826b8d453121ebe46b3863fc148`
  (the last commit before the Package B world-model change), on 2026-10-17.
- Size 13052 bytes, SHA-256 `da67913b6d2cbeea39424120129930cbb2fa4e9a673a3df7e45b6e8f51d44683`
  (see `SHA256SUMS.txt`; also pinned in `packages/sim-core/test/legacyFixtureIntegrity.test.ts`).
- It must NEVER be regenerated with newer code. It exists so that migration and legacy
  verification are tested against real Package A bytes, not a reconstruction.
- The Package A golden values it carries are also preserved in
  `evidence/package-a/golden-expected-world-model-v1.json`.

## package-b-world-v2-snapshot.json

A genuine Package B career (world model v2): the genesis snapshot plus all 20 committed
commits of the `package-b-golden-v1` scenario, with the accepted Package B golden values embedded.

- Generated on 2026-10-17 from the accepted Package B code (source identical to `f50cb2119b874542787241d1f1767fe01865efcd`,
  tag `package-b-acceptance-20261017`), at repository commit `d6fe95e73b7bf7916be3949f8c8a1deea595480e`,
  BEFORE the Package C world-model change.
- Size 542740 bytes, SHA-256 `68a6bbc87cecc252a6695be284bf0ba0796a3d383388c561d3f5dd5352b86d84` (see `SHA256SUMS.txt`; also pinned in
  `packages/sim-core/test/legacyFixtureIntegrity.test.ts`).
- It must NEVER be regenerated with newer code.
- The Package B golden values are also preserved in `evidence/package-b/golden-expected-world-model-v2.json`.

## package-c-world-v3-snapshot.json

A genuine Package C career (world model v3): the genesis snapshot plus all 100 committed
commits of the `package-c-golden-v1` scenario, with the accepted Package C golden values embedded.

- Generated on 2026-10-17 from the accepted Package C code (source identical to `dd80769755145c6fba8c156ae68ff6cdcf1fe408`,
  tag `package-c-acceptance-20261017`), at repository commit `77be85e`, BEFORE the Package D world-model change.
- Size 10233474 bytes (compact JSON, one line), SHA-256 `1cd132df373ccabdf5093079fed48d35ed1854807729edf1c505dffcad44aafe`
  (see `SHA256SUMS.txt`; also pinned in `packages/sim-core/test/packageCWorldMigration.test.ts` and
  `packages/sim-core/test/legacyFixtureIntegrity.test.ts`).
- It must NEVER be regenerated with newer code.
- The Package C golden values are also preserved in `evidence/package-c/golden-expected-world-model-v3.json`.
## package-d-world-v4-snapshot.json

A genuine Package D career (world model v4): the genesis snapshot plus all 41 committed
commits of the `package-d-golden-v1` scenario, with the accepted Package D golden values embedded.

- Generated on 2026-10-18 from product code identical to accepted Package D commit
  `cc29f6ebb0c912a3d69d52a67aee8635e703d299`, tag `package-d-acceptance-20261017`,
  BEFORE the Package E world-model change.
- Size 20607643 bytes (compact JSON, one line), SHA-256
  `8c7a96f497a097736def54cd9c8de117ce0ebc5571559095e4845f88208809df`
  (see `SHA256SUMS.txt`; pinned by migration/integrity tests).
- It must NEVER be regenerated with newer code.
- Accepted Package D identity: fingerprint
  `30406fda343b9d8f4c25d560b12033a8bb27eb11de58cb8d5ce14989a2da3849`,
  chain head `e692b2516edefdaf1475e212cfe90b0d671d0cd77353fbba476afc443215e483`,
  revision 41, event count 125, RNG draws 82.

## package-e-world-v5-snapshot.json

A genuine Package E career final snapshot (world model v5), frozen immediately before the Package G world-model change.

- Generated on 2026-10-19 from committed pre-G state `5b6a080560b9165df8b6714257b58d0a1fc3ab84`.
- Size 4947994 bytes (compact canonical JSON), SHA-256 `5a66d68905756d7b621b7d164881f4c143b4f6472a0bc6c4033785f982a870b3` (see `SHA256SUMS.txt`; pinned by migration/integrity tests).
- It must NEVER be regenerated with newer code.
- Accepted Package E identity: fingerprint `563a593956a1416cb563b84082ce2fb03693ac1a684834c29b16508f3d2bd19a`, chain head `b4cdd56de7f67017051ddda965948d9b40a99baf2665f2e69ebca8735de6e2d7`, revision 17, event count 344, RNG draws 5452.
