# Sport Sim — Package G Live Game Authority Design Specification

**Date:** 2026-10-19
**Status:** DESIGN COMPLETE — awaiting required written-spec review before implementation planning
**Authoring baseline:** `package-e-implementation` at `43e4ac7`
**Purpose:** Extend accepted Package E football into a resumable, authoritative live-game system with rare high-leverage organizational interventions, while preserving one resolver, deterministic replay, authority boundaries, crash safety, and Package F product principles.

## 1. Product intent

Sport Sim remains a professional-football front-office / franchise-rebuild / GM career RPG.

The player does not become an offensive coordinator simply because the game is now interactive. The live-game fantasy is:

> Watch the organization you built execute. When a genuinely consequential decision reaches your desk, make it under uncertainty and live with the consequence.

Package G should make Game Day more consequential and emotionally alive without turning the product into Madden-style play calling, a choose-your-own-adventure overlay, or a fake interactive presentation over a result that was already decided.

A normal game may produce zero human-facing interventions. A chaotic game may produce a few. The simulation must never manufacture a prompt merely to keep the user engaged.

## 2. Chosen direction and rejected alternatives

Package G chooses **rare high-leverage intervention** rather than frequent tactical control.

Rejected product approaches:

1. **Frequent strategic prompts** such as every fourth down, timeout, tempo choice or broad play-family decision. This dilutes the GM/front-office identity and makes the user functionally become the head coach.
2. **Full play-calling control.** This would create a different game from the product promise and would encourage a second gameplay-control layer that competes with the organizational simulation.
3. **Pre-resolve the full game and show fake choices afterward.** Rejected because the choice would not be causal.
4. **Create a second interactive football engine.** Rejected because Fast Sim, GameCast, CPU-vs-CPU and interactive play would eventually diverge.

Package G instead extends the existing Package E resolver into a resumable authoritative game-session model.

## 3. Non-negotiable inheritance from A–F

- `FootballWorld` remains the only authoritative world.
- `WorldKernel` remains the only authoritative committer.
- `resolvePlay` remains the one authoritative football play resolver.
- The world RNG remains the only gameplay RNG source.
- Presentation, animation speed, reveal cadence, watching, skipping and explanation consume zero gameplay RNG.
- Human and CPU organizations obey the same football, authority, medical, workload and information rules.
- Medical truth remains Package D truth.
- Authority/mandate/protected-constraint truth remains Package B truth.
- Roster/contract/acquisition truth remains Package C truth.
- Development/readiness/role-knowledge truth remains Package D truth.
- Ordinary UI never exposes latent capability, latent healing truth, hidden opponent state, private RNG rolls or debug coefficients.
- There is no universal OVR, fixed potential, trade-value oracle, offer-score oracle or live-game “best decision” meter.
- Historical facts, beliefs, interventions and decision receipts remain immutable as-of records.
- Rejected commands consume no RNG and mutate no authoritative state.

## 4. Package G scope

Package G owns:

- resumable authoritative game sessions;
- deterministic game segments that reuse Package E `resolvePlay`;
- durable in-progress football state;
- rare intervention detection at legal football boundaries;
- durable intervention records and decision receipts;
- authority-safe live-game action routing;
- deterministic continuation after intervention;
- Fast Sim / Condensed / Full live-game orchestration over the same session machinery;
- force-close/reopen recovery for an in-progress game;
- anti-reroll and duplicate-action protections;
- Package F live GameCast integration for interventions and resumable sessions;
- Package G deterministic golden/Hermes/device evidence.

Package G does **not** own:

- individual offensive or defensive play calling by the GM;
- direct player control;
- a second football resolver;
- empirical NFL-wide calibration;
- full 32-club century certification;
- endogenous league tactical/meta evolution;
- giant playbook/content breadth;
- route-coordinate/collision graphics;
- cloud/accounts/community/challenges;
- monetization or App Store commercialization.

## 5. Authoritative live-game lifecycle

The canonical lifecycle becomes:

`pregame -> start session -> resolve segment -> optional intervention -> resolve intervention -> continue segment -> ... -> finalize game`

The current Package E atomic complete-game behavior becomes one orchestration of the same lower-level session machinery rather than a separate resolver.

A session is authoritative football state. A GameCast cursor is not.

The engine may resolve many plays inside one segment. The segment ends only at a deterministic legal boundary:

- a human-actionable intervention;
- a required durable checkpoint chosen by the Package G contract;
- game final.

A segment never ends in the middle of a play.

## 6. Game segment atomicity

Each segment is one atomic authoritative resolution unit.

All validation that can occur without randomness finishes before the first new football draw. Resolution occurs against local copies and a local deterministic RNG continuation. If any play, injury ingress, workload ingress, intervention creation or audit step fails, the entire segment rejects/faults and leaves world, RNG, audit chain and command-id history untouched.

On success, the segment commits together:

- current game state;
- newly resolved plays;
- score/clock/down/distance/possession;
- accumulated workload;
- medical events created by those plays;
- causal links;
- RNG continuation state;
- any newly created intervention;
- segment metadata/events.

There is no half-drive or half-injury commit.

## 7. Persistence cadence

Package G must avoid both per-snap commits and a fragile uncommitted whole game.

Default durable boundaries are:

- session start;
- a legitimate pending intervention;
- period/drive checkpoint only where the implementation plan proves it materially improves recovery without excessive revision/event volume;
- game final.

The implementation plan must measure event/revision volume before adding routine drive checkpoints. If intervention/final boundaries alone provide sufficient crash recovery and deterministic replay, prefer the smaller command footprint.

A presentation cursor may resume from UI state, but losing that cursor never changes football reality.

## 8. World model 6

Package G introduces **world model 6** because authoritative in-progress game state is new persisted meaning.

The existing `football` domain gains, conceptually:

- `gameSessions`;
- `gameInterventions`.

Existing Package E historical collections remain semantically unchanged:

- fixtures;
- designations;
- gamePlans;
- games;
- plays;
- causalLinks.

Migration from world model 5 to 6 adds empty live-session/intervention collections and preserves all prior football facts exactly in meaning. Old accepted goldens are never rewritten; new current-model golden variants are added as required by existing project policy.

## 9. GameSession contract

A `GameSession` represents exactly one fixture being actively resolved.

It must retain enough authoritative state to continue deterministically without reconstructing hidden mutable state from presentation:

- stable session id;
- fixture id and participating organizations;
- status such as `in_progress | awaiting_intervention | finalizing`;
- exact current `GameState`;
- committed game-plan/designation references;
- game id reserved/associated with the session;
- first/last play sequence or equivalent partial-ledger identity;
- RNG draw start and current continuation identity;
- segment count;
- accumulated game participation/workload state not otherwise derivable safely;
- pending intervention id when one blocks continuation;
- created-at / updated-at logical football dates and source command references as appropriate.

The persisted session must not contain private diagnostic margins or raw hidden RNG roll values.

Only one active session may exist for a fixture. A final fixture cannot start a session. An unfinished live session blocks calendar advancement beyond that fixture.

## 10. GameIntervention contract

A `GameIntervention` is not a UI prompt. It is a durable authoritative record that a modeled football situation created a legitimate organizational decision.

It records:

- stable intervention id;
- session / fixture / source-play identity;
- organization affected;
- decision category;
- trigger kind;
- public/organization-legitimate situation facts available at the boundary;
- source medical/workload/role/plan references where applicable;
- authority participants / required rights;
- legal action vocabulary;
- default or delegated fallback policy reference;
- status `pending | resolved`;
- resolution/decision-receipt references.

It never stores a hidden optimum, exact win-probability change, private counterfactual success percentage or “correct” answer.

## 11. Intervention philosophy

A game pauses for the human only when all of the following are true:

1. a real modeled trigger occurred;
2. the trigger is evaluated at a legal pause boundary;
3. there are at least two materially different legal responses, or one explicit acknowledgement/escalation is required by authority;
4. the user's actor legitimately owns or participates in the relevant decision category;
5. the decision has not already been delegated away under a binding mandate/fallback;
6. presenting it does not leak hidden truth;
7. resolving it can legitimately affect future football or organizational history.

No fake drama generator exists.

## 12. Initial intervention families

Package G should begin with a deliberately small set.

### 12.1 Medical / workload escalation

A new injury, worsening functional situation, or accumulated workload may create an intervention when Package D truth and organizational policy make a real usage decision necessary.

Medical clearance remains a hard boundary:

- not cleared means no “play anyway” option;
- cleared with limits may permit choices within those limits;
- medical recommendation, coaching usage intention and player preference remain distinct facts;
- no user choice may override hard medical/legal constraints merely because the game is important.

Representative choices may include protect/remove, reduce role/workload, or continue within allowed limits.

### 12.2 Emergency personnel / role response

Loss or restriction of a key player may create a decision when the committed game plan can no longer be executed cleanly or a meaningful organizational contingency must be chosen.

Candidates are constrained by actual active designations, roster legality, role knowledge, workload and authority. The game cannot teach a new role instantly or fabricate a competent substitute.

### 12.3 Exceptional organizational / scheme directive

At sensible boundaries, a legitimate authority holder may choose broad intent such as protecting a player, shifting responsibility toward an existing contingency, or changing an already-supported usage emphasis.

This is not individual play calling. Ordinary concept/formation/call selection remains with the coaching selection system.

## 13. Decisions that stay with coaches

By default Package G does not stop the GM for:

- ordinary offensive play choice;
- ordinary defensive call choice;
- target selection;
- formation selection;
- routine fourth-down logic;
- routine timeout usage;
- normal clock management;
- normal special-teams call selection.

Future career-role designs may explicitly expand game-day authority, but Package G does not grant those rights to the human by default.

## 14. Authority and delegation

Every live intervention routes through existing authority semantics.

`propose`, `advise`, `approve`, `veto`, `execute` and `communicate` remain distinct rights. A human GM who only holds `advise` may not receive a disguised execute button.

Mandates may narrow authority and define fallback behavior but never manufacture authority. Protected constraints remain enforceable during live games.

If the relevant decision was legitimately delegated before kickoff, the delegated policy/actor may resolve it automatically. The UI may explain what happened, but it must not ask the GM to override a decision they do not own.

## 15. CPU / human symmetry

CPU organizations use the same intervention detector, legality rules and decision vocabulary.

CPU resolution uses staff/mandate/policy inputs available to that organization, never hidden opponent truth or special difficulty buffs.

A CPU decision may be auto-resolved without product presentation, but the authoritative meaning is the same as a human-side intervention record resolved by a legitimate actor.

## 16. Fast Sim, Condensed and Full GameCast

There remains exactly one football outcome path.

All three product modes consume the same resumable game-session engine and the same `resolvePlay` implementation.

- **Full GameCast** reveals the supported play stream and pauses when an unresolved human-actionable intervention reaches the presentation boundary.
- **Condensed GameCast** reveals selected authoritative plays/segments and pauses for the same unresolved human-actionable intervention.
- **Fast Sim** suppresses presentation and uses the organization's recorded delegation/default policy for decisions the player has elected not to handle live.

Presentation speed, reveal density and animation never alter football.

If two runs use the same pregame world, same authoritative decisions/policies and same command sequence, football facts and RNG progression must be identical.

If a human makes a different legitimate authoritative choice, the later result may differ. That is intended causality, not a parity failure.

Audit/event-chain identity is required only when the authoritative command sequence and actors are the same. Different legitimate decision commands are real history and may change revision/event-chain/fingerprint identity.

## 17. Fast Sim delegation rule

Fast Sim must not secretly convert a presentation setting into a hidden football modifier.

When a human-controlled organization has a decision that would have paused live GameCast, Fast Sim may proceed only through an explicit, pre-existing delegation/default rule or a clearly defined product action equivalent to “use my existing game-day fallback policy.”

The fallback itself is authoritative/auditable policy. The fact that animations were skipped is not.

If no valid fallback exists for a blocking decision, Fast Sim must stop and surface the decision rather than invent an answer.

## 18. Anti-reroll / save-scum contract

Once football reality is committed, reopening the app can never ask the resolver to create that same reality again.

A committed session/intervention boundary restores exactly:

- score and clock;
- down/distance/possession;
- resolved plays;
- workload and medical consequences;
- RNG continuation state;
- pending intervention;
- authoritative references and receipts.

Force-closing after an intervention appears does not remove or reroll the trigger. Force-closing after resolving an intervention does not return to the unresolved choice.

Duplicate command IDs, stale revisions, duplicate intervention resolution and attempts to restart/finalize the same session reject before new gameplay RNG or authoritative mutation.

## 19. Presentation / authoritative separation

GameCast reveal position remains non-authoritative UI state.

The authoritative segment may already be committed through play 20 while Full GameCast is visually revealing play 12. Closing/reopening may restore the reveal cursor when possible, but it may never rewind authoritative football to play 12.

A presentation failure cannot corrupt or partially alter a live session.

## 20. Finalization

When a session reaches legal final state, finalization produces the same classes of accepted Package E truth:

- immutable `FootballGameRecord`;
- final fixture status/game id;
- reconciled score/statistics;
- participation summary;
- medical episode references;
- causal links;
- RNG start/count identity;
- observation claims/evidence supported by the accepted Package E contract.

A finalized game removes/marks the session non-active and permits logical calendar advancement again.

Finalization cannot occur twice.

## 21. Package F live-product integration

Package F's Game Day/GameCast surfaces evolve from “reveal an already-final game” to “reveal committed live segments and surface a real decision when the authoritative session is waiting.”

The visual anchor remains score, period/clock, possession, down/distance and field position.

When an intervention occurs, the product should show:

- what happened;
- what is known now;
- whose decision it is;
- staff/medical/player views that are legitimately available;
- legal options;
- what constraints make an option unavailable;
- no fake optimum meter.

The user should be able to inspect relevant player/medical/role context without losing the live-game state.

After resolution, GameCast continues from the exact committed session.

## 22. UX frequency and friction law

A live-game decision must be rare enough that it feels important.

The same intervention type may not repeatedly nag the user when nothing material changed. A resolved usage directive remains effective according to its scope until a new trigger materially changes the decision state.

Routine games should be watchable without constant taps. Fast Sim remains genuinely fast.

Reduce Motion, VoiceOver and backgrounding must preserve all decision information and never alter football semantics.

## 23. Error and recovery behavior

Live-game errors are handled proportionally:

- invalid/stale decisions reject without RNG/mutation;
- authority changes invalidate now-illegal actions rather than silently substituting another actor;
- an unavailable roster/player option is removed with an explicit reason;
- a persisted session that fails integrity checks is handled through the existing verified-snapshot recovery path, never silently repaired from presentation state;
- app background/foreground events issue no football commands by themselves.

If recovery restores an older verified snapshot, the product must disclose that recovery just as Package F requires elsewhere.

## 24. Performance and storage constraints

Package G must prove that resumability does not turn long saves into unbounded command/event bloat.

The implementation plan must measure at least:

- average and p95 authoritative segments per game;
- intervention frequency per game;
- events and serialized bytes added by a game;
- Fast Sim throughput versus Package E baseline;
- 100+ consecutive synthetic game-session resolutions without memory growth indicating retained transient traces;
- current-game resume latency on the target iPhone.

Private per-play traces remain ephemeral. Persist only facts needed for replay, audit, continuation, statistics, medical/workload ingress, causality and product disclosure.

## 25. Determinism and parity contract

Package G acceptance must prove:

- same world + ruleset + authoritative command sequence + RNG state => same football facts;
- segmentation does not change play outcomes versus resolving the same decision path continuously;
- Node and Hermes produce identical canonical Package G scenario output;
- rejected/stale/duplicate commands consume zero additional gameplay RNG;
- presentation operations consume zero gameplay RNG;
- serialize/reload/resume at every supported session boundary reproduces uninterrupted continuation;
- fallback/delegated decisions are deterministic from their recorded inputs;
- human and CPU resolution use the same legality and intervention semantics.

## 26. Acceptance torture scenarios

### 26.1 No-intervention equivalence

Run an accepted pregame state through the new session engine with no human-actionable intervention. Compare against the equivalent continuous decision path. Score, plays, stats, injuries, workload facts and RNG consumption must match.

### 26.2 Medical interruption

Create a deterministic game path where a relevant player incurs a medical/workload trigger. Verify the game stops only at the legal boundary, the injury/workload truth is already committed, legal choices respect clearance, and reload restores the identical pending intervention.

### 26.3 Choice changes consequence

From the same committed intervention boundary, resolve two separately constructed test worlds with two different legal authoritative decisions. Prove the command difference—not presentation—creates any later divergence.

### 26.4 Force-close before decision

Persist a pending intervention, destroy/recreate lifecycle/kernel state, reload and confirm byte-stable authoritative situation, RNG continuation and allowed actions.

### 26.5 Force-close after decision

Commit an intervention resolution, reload, and prove the previous choice cannot be re-opened or changed.

### 26.6 Duplicate and stale abuse

Spam start/advance/resolve/finalize commands with duplicate IDs, stale revisions and already-resolved intervention ids. Every invalid attempt must leave world/RNG/audit state unchanged.

### 26.7 Authority revocation

Create a pending intervention, then test the legal consequences of authority having changed before resolution under supported semantics. The product cannot manufacture execute authority or silently choose for the revoked actor.

### 26.8 CPU symmetry

Run the same intervention family for a CPU organization through its legitimate policy/authority path. Confirm no human-only legality or omniscient data is used.

### 26.9 Presentation torture

Repeatedly change Full/Condensed reveal speed, background/foreground the app, skip presentation, inspect player detail and return. No presentation operation may alter authoritative football.

### 26.10 Long-game / overtime

Exercise long regulation and overtime paths with multiple segment boundaries and confirm reconciliation, RNG identity, no double-finalization and no infinite-loop behavior.

### 26.11 Medical/workload edge cases

Exercise hard no-clearance, capped workload, exhausted eligible replacements and conflicting recommendation/usage intent. Hard constraints always win; disagreement remains visible rather than averaged away.

### 26.12 Fault injection

Inject faults after segment resolution but before kernel commit and during persistence boundaries. Verify all-or-nothing state and verified recovery.

## 27. Physical iPhone acceptance

Package G is not accepted on automated tests alone.

Physical-device acceptance must cover:

- start live game;
- watch Full GameCast across multiple committed segments;
- receive and inspect a legitimate intervention;
- open relevant player/medical context and return without losing game state;
- resolve the intervention;
- background/reopen before and after a decision;
- switch to condensed presentation;
- skip ahead where legal;
- finish game and reach postgame/Sunday Proof;
- verify no duplicate resolution on reopen;
- Reduce Motion pass;
- VoiceOver pass through live situation and decision actions;
- warm resume/navigation responsiveness.

Any authoritative mismatch, reroll, duplicate decision, inaccessible critical action, hidden-truth leak or presentation-caused football change blocks acceptance.

## 28. Package G evidence

Package G must add a deterministic canonical scenario/golden that includes at least one live session and at least one intervention boundary.

Evidence must pin:

- world model version;
- final world fingerprint for the canonical command path;
- event-chain head;
- RNG start/count/ending state identity;
- session/intervention identities;
- game score and play count;
- ledger/statistics hashes;
- serialized/reload continuation equality;
- Node/Hermes parity;
- physical-iPhone acceptance observations.

Existing A–F evidence remains green or any intentional model-bump changes are represented through the project's versioned current-model-golden policy rather than rewriting historical expected files.

## 29. Implementation sequencing principles

The later implementation plan should decompose Package G so the most dangerous authority changes are proven before product polish:

1. world model 6 + migration;
2. pure session state and segment resolver extracted from Package E complete-game composition;
3. intervention detection contract;
4. authoritative commands / kernel routing;
5. medical/workload intervention family;
6. emergency personnel/role response;
7. delegation/CPU fallback path;
8. Fast Sim compatibility/equivalence;
9. Package F live GameCast product integration;
10. persistence/recovery and anti-reroll torture;
11. golden/Hermes evidence;
12. physical iPhone acceptance.

The implementation plan must use TDD and defined integration checkpoints rather than full CI after every small edit.

## 30. Explicit later-package roadmap boundary

Package G intentionally stops after proving authoritative resumable football and rare live organizational decisions.

Likely later package groups remain:

- empirical football/statistical/injury/economic calibration;
- full 32-club vertical-slice simulation and multi-decade/century stress certification;
- richer league tactical/meta evolution and coaching ecology;
- expanded playbook/content depth;
- final product hardening, beta telemetry and exploit/balance testing;
- optional cloud/social/commercial launch systems.

These should become explicit later package specs rather than being smuggled into G.

## 31. Final design test

Every Package G task must pass these questions:

1. Does it preserve `resolvePlay` as the one football resolver?
2. Is every new authoritative mutation committed only through `WorldKernel`?
3. Can the game be force-closed at any supported boundary without rerolling committed reality?
4. Does the human receive only decisions they legitimately own or participate in?
5. Could the same mechanism run for a CPU organization without special rules?
6. Does presentation remain incapable of changing football?
7. Is the intervention generated from real modeled state rather than scripted drama?
8. Are medical and protected constraints impossible to override through product convenience?
9. Does the feature improve the GM/organizational fantasy instead of turning the user into a coordinator?
10. Will the repeated-game experience remain fast enough for hundreds of games and multi-decade careers?

If any answer is no, redesign before implementation.

## 32. Design conclusion

Package G evolves Package E's atomic Sunday resolver into a resumable, deterministic live-game authority system without creating another game engine.

Its purpose is not to maximize button presses. Its purpose is to let the organization the player built encounter real Sunday problems, route those problems through the same authority, medical, workload, roster and information systems already modeled, and occasionally put a consequential decision in front of the person who actually owns it.

The desired feeling is not “I control every snap.” It is:

> I built this organization. I hired these people. I set these constraints. Now something important has happened, it is genuinely my call, and the simulation will remember what I chose.

## 33. Self-review rulings that remove implementation ambiguity

The design self-review found three places where implementation must be explicit rather than inferred.

### 33.1 Authoritative command surface

The implementation plan should use a minimal command vocabulary, conceptually:

- `StartGameSession { fixtureId }` — validates the same due-game/designation/game-plan legality Package E already requires, creates the initial in-progress session and stable game identity, and consumes no gameplay RNG merely for starting the session;
- `AdvanceGameSession { sessionId }` — resolves the existing `resolvePlay` path from the exact stored session/RNG state until the next required boundary or final state;
- `ResolveGameIntervention { interventionId, action... }` — revalidates current authority, constraints and intervention revision, records the immutable resolution, applies only prospective legal effects, and consumes no football RNG unless the chosen modeled action explicitly requires a named deterministic draw;
- existing `ResolveScheduledGame { fixtureId }` — remains a supported compatibility/progression command but must be reimplemented as orchestration over the same session/segment primitives rather than retaining a second complete-game resolver.

`AdvanceDays` must reject crossing a due fixture with either no session or an unfinished active session.

The exact names may change in the implementation plan if existing command conventions demand it, but the semantic split above is mandatory.

### 33.2 Pregame snapshots remain immutable; live changes are prospective overlays

A mid-game intervention may never rewrite the immutable Package E game-plan snapshot, historical designations or already-resolved plays.

A resolved intervention acts prospectively from an explicit play/segment boundary. Its resolution record carries enough canonical scope/effect data to derive the live session's current directives (for example workload cap, allowed active-role substitution or supported contingency emphasis) for later call/lineup selection.

The resolver composes:

`immutable pregame plan/designations + resolved prospective session directives -> legal selection view for the next play`.

No directive can retroactively alter old calls, participation, statistics, workload, injuries or causal links.

### 33.3 Same-day game-time medical assessment needs a Package-D-owned seam

The existing Package D `ReassessMedicalEpisode` path intentionally requires positive elapsed logical days and therefore cannot be reused as a fake sideline recheck during the same game.

Package G may add a narrowly scoped **Package-D-owned pure game-time medical ingress/assessment interface** for football-created episodes. It must:

- accept only factual football injury/usage context already produced by the authoritative session;
- preserve latent medical truth ownership in Package D;
- create only legitimate organization-visible assessment/recommendation/clearance facts;
- respect `medical_clearance` authority and existing protected constraints;
- never expose structural severity/healing truth directly to ordinary UI;
- use no wall-clock entropy;
- if uncertainty requires randomness, consume it from the same world/session RNG in a named canonical draw position covered by Node/Hermes parity tests;
- compose atomically into the same game segment so an intervention cannot exist without the medical facts that justify it.

Hard medical unavailability always overrides workload/scheme preference. This seam exists to model what the sideline legitimately learns now, not to bypass Package D's daily healing/reassessment model.
