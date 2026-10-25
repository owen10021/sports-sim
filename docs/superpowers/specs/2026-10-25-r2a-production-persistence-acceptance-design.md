# R2A Production Persistence Acceptance Design

## Goal

Prove the rights-safe production universe can enter the existing persistence/replay system without a parallel save path.

## Scope

- Add one thin league-content helper that compiles, boots, and seals the production genesis through the authoritative sim-core kernel.
- Prove the sealed genesis stores, exports/imports, reloads, and passes full replay verification unchanged.
- Preserve the current fail-closed production-data gate; this slice does not waive V44 source/capability blockers.

## Non-goals

- No new persistence format.
- No mobile SQLite adapter changes.
- No CBA/accounting expansion.
- No regular-season roster-rule work.

## Design

`compileBootAndSealProductionLeague(...)` composes the existing `compileAndBootProductionLeague(...)`, `WorldKernel.fromGenesis(...)`, and `sealSnapshot(...)`. The snapshot therefore inherits the same world, ruleset, chain head, event count, known command ids, schema version, fingerprint, and content-hash rules as every other career.

Acceptance uses `MemoryCareerStore` as the reference `CareerStore` contract. It saves the sealed genesis, exports/imports the store state to simulate process restart, reloads the snapshot, and runs `verifyCareerReplay(...)`. Any mismatch is a test failure; no repair or normalization path is used.

## Success criteria

- Genesis snapshot is revision 0, eventCount 0, and byte-equivalent in world content to the booted production world.
- Store round-trip returns the same content hash, fingerprint, chain head, and world.
- Replay verification succeeds from the rehydrated store.
- Existing production-seed and league-content tests/typecheck remain green.
