# NFL Cap Acceleration Fidelity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add versioned, date-aware NFL-style signing-bonus and guaranteed-salary acceleration so imported contracts can preserve release/trade cap consequences without changing frozen Package A-F behavior.

**Architecture:** Keep the existing contract math as the legacy path when no new cap-accounting policy is declared. Add an opt-in `nfl_2026_signing_bonus_v1` cap-accounting policy to transaction rules, pure date-aware impact functions, then route release/trade/waiver and product previews through that policy. Old synthetic rules omit the field and must remain byte-identical.

**Tech Stack:** TypeScript, Vitest, deterministic sim-core pure functions, existing `TransactionRulesV1`/contract lifecycle.

**Spec:** `docs/superpowers/specs/2026-10-20-sport-sim-r2a-production-universe-identity-design.md`

## Global Constraints

- Package A-F frozen fixtures, goldens, event-chain heads, and Package F read-model hash must not change.
- Old transaction rules that omit the new policy retain the exact current legacy behavior and serialization.
- Money remains non-negative safe-integer authoritative state; no floating-point cap accounting.
- The production policy must be deterministic and date-aware; no runtime web lookups.
- Release/trade previews and committed results must use the same pure accounting functions.
- Rejected/stale/unauthorized commands remain byte-atomic and consume no RNG.
- Public reference data remains development/reference-side only; no NFL marks or real identities enter commercial output.

## Rule Evidence to Preserve

- NFL Football Operations describes dead money as paid/committed salary not yet charged and states that release dead money accelerates, with June 1 treatment splitting cap consequences across two seasons: `https://operations.nfl.com/calendar-events/nfl-free-agency/contract-language`
- CBA Article 13 Section 6 acceleration language distinguishes on/before June 1 from after June 1 and keeps signing-bonus proration with the original club on trade/waiver assignment. Cross-check against the official CBA before freezing production constants: `https://overthecap.com/collective-bargaining-agreement/article/13/section/6`

## Review Focus

- A release on May 31 versus June 2 must produce different dead-cap timing under `nfl_2026_signing_bonus_v1`, while legacy rules remain unchanged.
- A multi-year signing bonus traded after June 1 must not remain spread across all original future seasons.
- Future guaranteed base must remain **production-blocked** until CBA present-value semantics and payment timing are representable; nominal immediate acceleration is not enough to claim exactness.
- Post-June-1 designation accounting must enforce the per-club limit, remain auditable/atomic, and preserve the player's pre-designation cap treatment until June 2 rather than granting cap relief immediately.
- Front-office previews must exactly match the cap/cash consequences eventually committed by release, waiver, or trade.
- This package does **not** establish exact August preseason cap space: Top-51 accounting, credited/accrued service facts, experience-indexed minimums and organization-specific adjusted cap/carryover are a separate prerequisite plan.

---

### Task 1: Add an opt-in cap-accounting policy without changing legacy hashes

**Files:**

- Modify: `packages/sim-core/src/economy.ts`
- Test: `packages/sim-core/test/transactionRules.test.ts`
- Test: `packages/sim-core/test/packageFRecoveryR1Parity.test.ts`

**Interfaces:**

- Add optional `ContractRules.capAccounting?: { version: 'nfl_2026_signing_bonus_v1'; postJune1DesignationLimit: number }`.
- Omitted field means the exact legacy scheduled-dead-cap behavior.

- [ ] Write RED parser tests proving `nfl_2026_signing_bonus_v1` is accepted, malformed policy is rejected, and omitted policy normalizes with no added serialized field.
- [ ] Implement optional parsing/typing only; do not route commands yet.
- [ ] Run transaction-rule tests and frozen Package F parity.
- [ ] Commit `feat(sim-core): declare nfl cap accounting policy`.

### Task 2: Implement pure date-aware release and assignment impact

**Files:**

- Modify: `packages/sim-core/src/contractMath.ts`
- Test: `packages/sim-core/test/contracts.test.ts`
- Test: `packages/sim-core/test/contractCommands.test.ts`

**Interfaces:**

- Add `releaseImpactAt(rules, terms, disposition): ReleaseImpact` where disposition includes logical date, league season, and optional post-June-1 designation.
- Add `tradeImpactAt(rules, terms, disposition): TradeImpact` with the same date-aware accounting boundary.
- Existing `releaseImpact` and `tradeImpact` remain the legacy functions used when policy is omitted.

- [ ] Write RED tests for May 31, June 2, final contract year, future guaranteed base, trade assignment, and integer conservation of all bonus proration.
- [ ] Implement `nfl_2026_signing_bonus_v1` signing-bonus acceleration: pre-June-1 unamortized signing bonus accelerates to the current league year; post-June-1 current-year proration remains current and future signing-bonus proration accelerates to the next league year. If a release would trigger guaranteed salary in a future season, **fail closed** until present-value/payment-timing semantics exist.
- [ ] Prove cap/cash conservation and deterministic insertion-order independence; retain RED/GREEN receipts for both the initially incorrect post-June-1 guarantee timing assumption and the final fail-closed present-value boundary.
- [ ] Commit `feat(sim-core): add date aware nfl contract impacts`.

### Task 3: Route releases, waivers, trades, and previews through one accounting path

**Files:**

- Modify: `packages/sim-core/src/contractLifecycle.ts`
- Modify: `packages/sim-core/src/assets.ts`
- Modify: `packages/sim-core/src/acquisitionImpact.ts`
- Modify: `packages/sim-core/src/acquisitionView.ts`
- Modify: `packages/sim-core/src/packageFFrontOfficeView.ts`
- Test: `packages/sim-core/test/waivers.test.ts`
- Test: `packages/sim-core/test/tradeCommands.test.ts`
- Test: `packages/sim-core/test/packageFFrontOfficeView.test.ts`

**Interfaces:**

- All new-policy previews and commits consume the same date-aware impact helpers.
- Legacy policy continues calling the frozen legacy helpers and must produce byte-identical Package C-F fixtures.

- [ ] Write RED preview-versus-commit parity tests for release, waiver assignment, and trade on both sides of June 1.
- [ ] Route lifecycle and transaction paths conditionally on `capAccounting.version`.
- [ ] Verify old synthetic scenario hashes/goldens are unchanged.
- [ ] Commit `feat(sim-core): route nfl cap impacts through transactions`.

### Task 4: Add auditable post-June-1 designation enforcement

**Files:**

- Modify: `packages/sim-core/src/contracts.ts`
- Modify: `packages/sim-core/src/contractLifecycle.ts`
- Modify: relevant release command/proposal files found during implementation
- Test: `packages/sim-core/test/contractCommands.test.ts`
- Test: `packages/sim-core/test/acquisitionExploits.test.ts`

**Interfaces:**

- New-policy release input can request ordinary or post-June-1-designated treatment.
- New-policy termination records persist the chosen cap treatment only when the policy is active; legacy records omit the field.
- The per-club designation count is derived from authoritative termination history, not mutable cached counters.

- [ ] Write RED tests for zero, one, two, and third designation; stale/retry/fault injection; and post-June-1 requests that do not need designation.
- [ ] Implement validation and persisted audit evidence without adding legacy fields to old scenarios.
- [ ] Prove identical retry does not consume another designation.
- [ ] Commit `feat(sim-core): enforce post june 1 designations`.

### Task 5: Unlock only the contract classes the new policy actually proves

**Files:**

- Modify: `packages/reference-data/src/contractAudit.ts`
- Test: `packages/reference-data/test/contractAudit.test.ts`
- Update after real acquisition: `packages/reference-data/data/2026-preseason/contract-audit.json`

**Interfaces:**

- `auditContractRepresentability` may remove `signing_bonus_acceleration_timing_unsupported` and/or `future_guarantee_acceleration_timing_unsupported` only when the supplied transaction rules declare the proven `nfl_2026_signing_bonus_v1` behavior.
- Option years, void years, incentives, option bonuses, workout bonuses, per-game bonuses, and guaranteed roster bonuses remain blocked until separately modeled.

- [ ] Write RED audit tests demonstrating that legacy rules remain blocked and `nfl_2026_signing_bonus_v1` unlocks only covered contract structures.
- [ ] Implement policy-aware audit classification.
- [ ] Run all reference-data tests, whole workspace typecheck, A-F goldens, frozen Package F parity, and diff checks.
- [ ] Commit `feat(reference-data): recognize nfl cap fidelity policy`.
