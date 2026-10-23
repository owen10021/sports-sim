# Sport Sim Recovery Ã¢â‚¬â€ Canon vs Code Ledger

**Audit date:** 2026-10-20
**Purpose:** single recovery ledger reconciling the canonical product/research intent with the current `package-g-implementation` codebase. This file is a recovery aid; it does not supersede approved constitutional architecture or package specs.

## Status vocabulary

- **BUILT** Ã¢â‚¬â€ authoritative implementation exists and is covered by tests/receipts.
- **PARTIAL** Ã¢â‚¬â€ meaningful implementation exists, but the canonical experience or fidelity is incomplete.
- **UI-ONLY** Ã¢â‚¬â€ truthful presentation exists without the later authoritative domain promised by canon.
- **MISSING** Ã¢â‚¬â€ canonical requirement is not authoritatively implemented.
- **SUPERSEDED** Ã¢â‚¬â€ prior implementation/evidence remains historical evidence but is no longer the product acceptance target.

## Non-negotiable recovery rule

Do not fill a missing domain with fake UI. R1 may only reorganize knowledge-safe existing truth. R2 owns workbench/front-office product recovery. R3 requires a separate domain design for owner/career/people/conversations. R4 owns league-scale generation/calibration/long-save ecology.

## Major-system ledger

| System / surface | Status | Evidence in current code | Recovery owner |
|---|---|---|---|
| One authoritative `FootballWorld` / `WorldKernel` | BUILT | `world.ts`, `kernel.ts`, authority/command modules, extensive sim-core tests | Preserve all releases |
| Determinism, event/RNG chain, replay | BUILT | `rng.ts`, `replay.ts`, `audit.ts`, package goldens/Hermes gates | Preserve all releases |
| Save/load/recovery | BUILT | persistence/recovery contracts, memory career store, Package G resumable game state | Preserve / G |
| Authority/delegation | BUILT | authority, authority commands, organization substrate, product read models | Preserve |
| Knowledge safety / imperfect information | BUILT | information, knowledge view, scouting/history, read-model leak tests | Preserve |
| Contracts & cap math | PARTIAL | contract math/lifecycle/commands, rookie contracts, economy exist; NFL-reference exactness/import snapshot not complete | R2 product; R4/reference calibration |
| Trades / free agency / waivers | PARTIAL | authoritative market/command foundations exist; workspaces remain Package-F-thin | R2 |
| Draft / scouting / board | PARTIAL | authoritative draft/scouting/board primitives exist; product workspace needs recovery | R2 |
| Medical / availability | BUILT foundation | medical domain and separation from recommendation/usage exist | R1/R2 presentation |
| Development | BUILT foundation | intent, resolution, passive development, role learning, audits exist | R1/R2 presentation |
| Relationships | PARTIAL | relationship domain/commands and commitments exist, but canonical persistent-people network is not complete | R3 |
| Persistent agents | PARTIAL | agent-related market/people substrate exists; no full persistent agent career/conversation simulation | R3 |
| Personality model | MISSING | no authoritative personality domain found in app/sim-core source audit | R3 |
| Conversation simulation | MISSING | no first-class structured conversation domain; prose must not fake it | R3 |
| Promises / commitments | PARTIAL | relationship commitments exist; canonical explicit conversational promise lifecycle is incomplete | R3 |
| Owner mandate / reviews / cash appetite | MISSING | organization authority substrate exists, but owner-career domain promised by canon does not | R3 |
| GM firing / unemployment / interviews / job offers | MISSING | no authoritative career job-market lifecycle | R3 |
| Career professional network / continuity | MISSING/PARTIAL | history/directory facts exist; career RPG network semantics do not | R3 |
| Play-level football engine | BUILT foundation | game resolver, play resolver, football stats/actions/injuries/rules | Preserve / G |
| Resumable live game authority | PARTIAL | Package G tasks 1Ã¢â‚¬â€œ2 committed; remaining G intentionally paused for product recovery | Resume after R1 |
| GameCast/postgame/Sunday Proof | PARTIAL | Package F read models and parity exist; presentation requires visual recovery | R1 + G |
| Today / GM desk | PARTIAL WIP | current uncommitted R1 Today model/screen exists; not yet accepted/committed | R1 |
| Team roster | PARTIAL WIP | current uncommitted performance/presentation recovery exists | R1 |
| Player profile | PARTIAL WIP | current uncommitted football-native profile recovery exists | R1 |
| League surfaces | PARTIAL WIP | Package F league read models exist; current visual cleanup WIP is mixed into tree | R1 polish / later R2 |
| Career tab | UI-ONLY | current R1 truthful current-role/history shell; future systems deliberately omitted | R1 shell, R3 domain |
| Saved / watchlist / notes / alerts / reminders | MISSING | no authoritative workbench implementation found | R2 |
| Simulation-grounded league pulse/news | PARTIAL | some current result/league material exists; no full grounded news/media system | R2+ |
| Global search/workbench | MISSING | canonical requirement not implemented as recovered product | R2 |
| 32-club calibrated league | MISSING | current scenarios are synthetic/small; no production 32-club calibration | R4 |
| NFL-reference snapshot/import/provenance | MISSING | architecture amendment specifies it; not implemented | R4/reference data package |
| Generated Universe mode | MISSING | world seeds exist, but not canonical generated 32-club ecosystem/modes | R4 |
| Staff carousel / coaching-personnel trees | MISSING | staff substrate exists; long-career ecology absent | R4 |
| Endogenous tactical/meta adaptation | MISSING | not found as canonical league-level adaptive ecology | R4 |
| Long-save awards/Hall/legacy | PARTIAL/MISSING | history/records substrate exists; canonical long-save experience incomplete | R4 |
| Visual world/club identity | PARTIAL WIP | R1 components/theme and visual recovery spec exist; still mixed/unaccepted | R1 |
| Visual QA automation | PARTIAL | Playwright browser harness now captures deterministic first-hour onboarding + Today/Team/League/Career baselines at 390Ãƒâ€”844; broader route matrix and native iPhone acceptance remain | Recovery infrastructure |
| Physical iPhone acceptance | SUPERSEDED | Package F walkthrough is defect evidence; R1 acceptance must restart | R1 Task 11 |

## Scope fence

### R1 Ã¢â‚¬â€ Product shell + first-hour identity

Authorized recovery plan: `docs/superpowers/plans/2026-10-19-sport-sim-recovery-r1-implementation-plan.md`.

R1 may recover visual language, Today/Team/League/Career shell, onboarding, roster performance, roster/player presentation, truthful Career shell, Front Office reachability and player-facing language. R1 **must not** fabricate owner pressure, reputation, conversations, promises, job offers, agent personalities or generated-league features.

### R2 Ã¢â‚¬â€ Workbench + football-operations product

Owns Saved/search/notes/alerts/reminders and redesign of scouting/draft/contracts/free-agency/trade/staff/organization plus grounded league pulse. Existing authoritative primitives should be reused rather than replaced.

### R3 Ã¢â‚¬â€ Career & people simulation

Requires its own approved domain design before code. It owns personality, persistent-agent semantics, structured conversations, explicit promises, richer multidimensional relationships, owner mandate/reviews, GM firing/unemployment/interviews/offers and professional-network continuity.

### R4 Ã¢â‚¬â€ Living league / authenticity / generated universe

Owns 32-club calibration, dated reference snapshots/provenance, generated universe modes, staff/player career ecology, league tactical adaptation, long-horizon stress and legacy depth. NFL-authentic rules/data fidelity is a simulation/content target; presentation identity remains replaceable/rights-safe.

## Mixed-WIP warning

The current worktree is intentionally **not clean** and contains a large R1/visual-recovery work-in-progress spanning mobile routes/components/tests plus a small sim-core Package-F rating/model migration. Do not blanket-reset, auto-format the entire repository, or commit all modified files as one unit. Stabilize by plan task and prove each slice before committing.

## Visual QA status

The recovery stack now has Playwright screenshot regression over the real Expo Web product path at a 390x844 iPhone-class viewport. The deterministic journey covers onboarding, Today, Team, a real player profile, a hidden Front Office trade route, League and Career, and rejects horizontal overflow plus browser page errors. These browser baselines are regression evidence, not art-direction approval, and they do not replace physical-iPhone acceptance for native performance, safe areas, typography, gestures or accessibility.

## Audit conclusion

The canonical vision was not missing. The codebase has a substantial trustworthy simulation foundation, but the product layer exposed too little of it, while major career/people and living-league systems were intentionally deferred or never implemented. Recovery should therefore preserve the engine, finish R1 cleanly, then implement R2/R3/R4 as explicit packages rather than pretending those systems already exist.
## Recovery infrastructure receipt - 2026-10-20 run 2

- Installed @playwright/test as a root development dependency and installed Playwright Chromium/FFmpeg/Winldd on the authorized Windows host.
- This establishes the browser-capture dependency required by the planned deterministic Expo Web visual-QA harness; fixture routes, screenshot specs, baseline policy and CI wiring remain to be added as a separate reviewable slice.
- No simulation authority or product behavior was changed by this infrastructure install.
- Existing mixed R1 WIP remains intentionally uncommitted as a whole; do not blanket-commit it.

## Recovery infrastructure receipt - 2026-10-20 run 3

- Added a deterministic Expo Web QA target on port 8090 and a Playwright screenshot-regression harness at a 390Ãƒâ€”844 iPhone-class viewport.
- Browser QA uses the same authoritative ProductSession/kernel with in-memory persistence only on web; iOS remains on SQLite. This prevents browser-only persistence limitations from creating a second simulation path.
- Captured and visually inspected approved baselines for Welcome, guidance, club selection, Today, Team, League and Career. The harness now catches clipping/layout drift before physical-device review.
- Verification: visual suite 1/1 green, seven screenshot baselines generated/inspected with the first four stable on immediate rerun; mobile TypeScript checks green; targeted diff check clean.
- Visual inspection also confirms the current R1 world is still too dark/placeholder-heavy (Northfield/Southport monograms, sparse identity, dashboard feel). These screenshots are regression evidence, not a claim that R1 art direction is accepted.

- QA hardening receipt (2026-10-20): first-hour Playwright gate now rejects horizontal viewport overflow and browser page errors on every captured primary surface; global journey timeout raised to 90s after a real cold-start RED timeout on the overnight runner. Re-run passed 1/1 in 33.0s. Targeted presentation/visual contract suite also passed 90/90.

## Recovery QA receipt - 2026-10-20 run 6

- Expanded the deterministic visual journey beyond shell screenshots into two high-risk seams: Team roster -> real player profile and Today -> hidden Front Office Trade Center. The gate now captures nine surfaces total and applies the same viewport-overflow/page-error checks to both new surfaces.
- The first RED run proved the original selector was hitting the QB filter rather than a roster row; the harness was corrected to use the player's accessible button label. A second RED exposed that browser history correctly returns profile -> Team, so the route proof now explicitly switches to Today before entering Trade Center. These failures improved the QA journey rather than being papered over.
- Visual inspection found concrete unresolved product defects: the Trade Center still exposes raw role enums/internal IDs (`running_back | player-nf-01`), and the current player profile exposes OVR plus capability-derived numeric attributes.
- **Stop condition:** the capability-derived `PackageFPlayerRating` WIP conflicts with the currently approved R1 contract (`no universal OVR/potential` and no hidden-truth reach-through) and changes Package F read-model hashes/golden identity. Do not commit or normalize that sim-core slice as R1 presentation work until the governing product/domain decision is explicitly reconciled. The QA evidence is preserved; no destructive revert was performed against the mixed WIP.
- The raw Trade Center language belongs to R2 product recovery; R1 may preserve reachability but must not pretend that workspace is visually accepted.

## Recovery reconciliation receipt - 2026-10-20 run 7

- Rechecked the mixed sim-core Package F rating migration against the approved R1 contract. It deliberately derives own-roster OVR/attributes from hidden capability truth, changes roster/player-profile read-model hashes, and advances the Package F golden from v2 to v3. That is a real domain-policy change, not presentation-only R1 work.
- The migration remains uncommitted and quarantined by policy. R1 Task 9 still requires authoritative Package F fingerprints/read-model hashes to remain unchanged by presentation recovery, so the v3 golden must not be normalized merely to make the mixed tree green.
- The untracked `2026-10-19-sport-sim-authenticity-universe-conversations-design.md` remains explicitly marked "written design for user review; implementation is not authorized." Its R3/R4 ideas may inform planning, but they are not promoted to canonical implementation authority by this recovery run.
- Updated the stale Visual QA section in this ledger: Playwright capture is now implemented and verified; physical-iPhone acceptance remains the outstanding native gate.

## R1 functional checkpoint disposition - 2026-10-20

- R1 is being locked as a **functional product-shell recovery baseline**, not as final visual acceptance. The prior mixed-WIP warnings and receipts above remain historical evidence of how the recovery was reached.
- Physical iPhone launch is proved through Expo Go after moving the authorized remote/Metro session to the visible `OWEN\RescueAdmin` console and verifying Expo CLI identity `owenrockk`. The exhaustive native route/performance/VoiceOver/maximum-Dynamic-Type/Reduce-Motion torture pass was not completed and is explicitly deferred rather than marked passed.
- Human art-direction signoff is **rejected**. The current product still reads too much like AI-generated software and lacks the player/team imagery, person identity, models/portraits and football-world atmosphere expected of the final game. Browser screenshots remain regression evidence only.
- R1 Today, Team and player dossier surfaces are therefore considered functionally recovered enough to build on, while League remains partial and Career remains a truthful shell awaiting R3 domain work.
- R2 must advance **depth and presentation together**. Its workbench/front-office redesign must reuse the existing authoritative trade, contract, free-agency, scouting, draft, staff and organization primitives while adding a rights-safe visual-identity/portrait/media asset pipeline rather than another typography-only dashboard pass.
- R2 interaction rule: keep the context needed for one football decision in the same workspace. Do not force repeated navigation between roster/depth/cap/contracts/market/scouting screens just to answer one football question.
- Saved/search/notes/alerts/reminders remain product-side workbench concerns unless a future approved design proves that a datum changes authoritative football truth. They must not be smuggled into the deterministic world/replay chain merely for UI convenience.

## R2A production-universe progress - 2026-10-21

- Task 6 is committed at `cbc327f` (`feat(league-content): compile fictional preseason identities`). The rights-safe compiler is deterministic, insertion-order stable, produces opaque stable person IDs, rejects exact/duplicate names, keeps reference IDs out of commercial content, and emits development-only name-echo review data.
- Task 7 is committed at `274892a` (`feat(identity): add persistent player visual dna`). `deriveVisualIdentity(personId, seedVersion)` now produces versioned deterministic visual DNA; 512 adversarial synthetic identities produced 512 unique fingerprints, and the shared mobile `PersonPortrait` proof keeps facial identity independent of affiliation and fails safely to fallback part IDs.
- Task 7 RED evidence: the focused run began with 4/4 league-content tests failing because `deriveVisualIdentity` did not exist and the mobile suite failing because `portraitModel` did not exist. GREEN verification then passed 13/13 focused identity/compiler tests, league-content and mobile typechecks, Prettier/diff checks, and Package A-F golden checks unchanged.
- Performance probe: 10,000 deterministic visual-profile derivations completed in 90.6 ms on the authorized Windows host. No cache was added because the pure derivation is not presently the roster-scroll bottleneck; real rendered-list profiling remains part of Task 9/10 acceptance.
- Curated portrait-part art has not been invented or generated by this task. The renderer is intentionally a tiny swappable proof behind `PersonPortrait`; authored production art remains a later visual-content step.
- Task 8 club identity is committed at `8ce7b2f` (`feat(league-content): define 32-club identity kits`). Exactly 32 original fictional club kits now carry unique IDs/names/abbreviations/marks, palettes, accessibility variants, uniform concepts, patterns, stadium hooks and regional hooks, with official-NFL nickname rejection and differentiation tests. The production roster/contract seed half remains fail-closed because `packages/reference-data/data/2026-preseason/` still contains only `source-manifest.json`: there is no acquired canonical 32-club snapshot or production `contract-audit.json` proving representability.
- Task 9 has begun only on the independent personnel-surface lane. Commit `8940bcc` (`feat(mobile): add persistent portraits to personnel surfaces`) routes roster rows and player profiles through the shared stable `PersonPortrait` abstraction using the frozen R2A visual seed and football person IDs only. RED was 2/2 failing before integration; focused GREEN is 17/17, mobile typecheck/lint/Prettier/diff checks are clean, and Package A-F goldens remain unchanged.
- Human visual QA explicitly did **not** accept the current portrait proof as production art. The real 390x844 Team render shows deterministic differentiated skin-tone/face discs, but they still read as placeholder primitives rather than credible people. The `05-team` baseline was intentionally not updated. Task 9 remains partial until authored portrait DNA is materially visible across roster/profile/news or league contexts and passes the human-eye bar.
- Current safe frontier: acquire/reconcile Task 5 production reference facts before compiling the neutral production seed; independently, Task 9 may continue only where it consumes already-authorized presentation identity without inventing production roster facts or weakening football authority.

- Task 9 independent identity-surface lane advanced at `e85a991` (`feat(mobile): extend persistent identity to league people`). The real League > People surface now uses the same `PersonPortrait` contract and frozen R2A visual seed as roster/profile, keyed only by stable football person ID plus current affiliation context. RED was 1/3 failing before integration; focused GREEN passed 6/6 across the R2A surface and portrait contracts. Mobile typecheck, zero-warning targeted ESLint, Prettier, diff checks and Package A-F golden checks all passed unchanged.
- Human art acceptance remains intentionally open: the renderer is still the primitive proof previously rejected as production-quality portrait art, so no visual baseline was normalized by this slice. Task 9 remains partial pending credible authored portrait presentation, broader Today/league-pulse identity use, and performance/visual acceptance.
- Task 9 identity-surface lane advanced at `7993cb7` (`feat(mobile): add identity to league transactions`). League transaction/news-style activity now renders the same stable `PersonPortrait` for the first legitimately exposed transaction player, keyed only by football person ID, frozen R2A visual seed and current organization context; transactions without a visible player remain portrait-free rather than inventing an actor. RED was 1/4 failing before integration; focused GREEN passed 18/18 across identity-surface, league-cleanup and transaction-humanization contracts. Mobile typecheck, zero-warning targeted ESLint, Prettier and diff checks passed.
- Adversarial review caught a UTF-8 mojibake regression introduced by the editing shell (`Â·` in the transaction page label) before acceptance. A new encoding guard was proved RED 1/5, the source was repaired without changing semantics, and commit `126da64` (`test(r2a): guard identity surface encoding`) keeps R2A-owned identity surfaces fail-fast against common mojibake markers. Fresh focused verification passed 14/14; mobile typecheck/lint/Prettier/diff checks passed; Package A-F golden checks all matched unchanged, including Package F read-model hash `2618b0374451e081d8275738b022c58b1008973cf1791ea4513fb6477d92ca39`.
- Task 9 remains partial: Today currently exposes club/game/decision/result facts but no legitimate person actor in its knowledge-safe model, so no portrait was fabricated there merely to satisfy a visual requirement. Human art acceptance also remains open because the primitive portrait renderer is still proof-quality rather than credible production portrait art. Task 8 production seed and Task 10 provenance acceptance remain blocked on the missing acquired Task 5 32-club reference snapshot/contract audit.
- Task 9 portrait-quality lane advanced at `60ecbb9` (`feat(identity): render deterministic facial dna`). A new contract was proved RED 1/4 against the former skin-tone-only face disc; the shared renderer now materially consumes stable face/hair/facial-hair/eye/brow/nose/mouth visual DNA without reference or latent football truth. Focused R2A identity tests are 10/10 green, mobile typecheck, zero-warning targeted ESLint, Prettier and diff checks pass, and Package A-F goldens all match unchanged (Package F read-model hash `2618b0374451e081d8275738b022c58b1008973cf1791ea4513fb6477d92ca39`).
- Visual QA exposed and fixed a pre-existing UTF-8 BOM in `apps/mobile/package.json` that prevented Expo from parsing the workspace at all; the fix is included in `60ecbb9`. The real 390x844 Team render now shows differentiated layered faces rather than blank face discs. The visual test still fails honestly at `05-team.png` by 3% because the accepted baseline predates portrait integration; the baseline remains intentionally unmodified pending final human acceptance. Current rendered portraits are a meaningful proof improvement but still not being declared production-art complete.
- Contract acquisition advanced from V10 to V11 on 2026-10-22 using a frozen published Tennessee UDFA guarantee-allocation table. The new receipt resolves only Tyren Montgomery and Mani Powell, whose aggregate guarantees/signing bonuses were already frozen in the Spotrac UDFA receipt; the new evidence supplies the exact base-guarantee split without changing aggregate economics. V11 is 2,927 total / 1,451 ready / 519 source-blocked / 957 capability-blocked, with `guarantee_allocation_unresolved` reduced 36 -> 34. Production seeding remains fail-closed.
- V11 verification: focused receipt/audit tests 2/2 green; full reference-data suite 37 files / 246 tests green; reference-data typecheck and root workspace typecheck green. The V10 -> V11 test proves exactly two rows changed and pins both predecessor and recovery-receipt SHA-256 provenance. No Package A-F simulation/read-model code changed in this slice.
- Contract acquisition advanced from V11 to V12 on 2026-10-22 using frozen published 2026 Packers/Falcons UDFA guarantee tables. Eight rows whose published total/signing/base split exactly agrees with the already-frozen Spotrac aggregate/signing evidence move from source-blocked to ready; Le'Meke Brockington remains intentionally blocked because no matching frozen Spotrac recovery row exists. V12 is 2,927 total / 1,459 ready / 511 source-blocked / 957 capability-blocked, with `guarantee_allocation_unresolved` reduced 34 -> 26. Production seeding remains fail-closed.
- V12 verification: genuine RED on the absent receipt; adversarial agreement checks require published total = frozen aggregate, published signing bonus = frozen signing evidence, and signing + base = aggregate. Focused V12 test 1/1 green; full reference-data suite 38 files / 247 tests green; reference-data and root workspace typechecks green; Prettier and `git diff --check` clean.

- 2026-10-22 R2A contract audit V13: froze aggregate 2026 UDFA guarantee-table evidence (HTML SHA-256 76cd1c9696c8dddde887c2e4db69d4912add5d22e166b7f2e5cb886ab62cd5e8) and cross-checked it against frozen Spotrac totals/signing bonuses. Exactly 12 previously unresolved allocations advanced; contradictory/ambiguous rows remain blocked. V13 = 2,927 total / 1,471 ready / 499 source-blocked / 957 capability-blocked; guarantee_allocation_unresolved = 14; production seed remains blocked. Verification: focused 1/1, reference-data 39 files / 248 tests, package + root typecheck, Prettier, diff-check green.
### 2026-10-22 — R2A contract acquisition V14
- Froze `udfa-guarantee-allocation-recovery-v4.json` from five contemporaneous team UDFA tables (Giants, Panthers, Colts, Bills, Texans), each acquired and SHA-256 pinned. Six rows advance only where published total/signing/base guarantee splits exactly agree with the frozen Spotrac aggregate/signing evidence: Damon Bankston, Isaia Glass, Geno VanDeMark, West Weeks, Bruno Fina, and Stephen Hall.
- `contract-acquisition-audit-v14.json` supersedes V13 deterministically: 2,927 total / 1,477 ready / 493 source-blocked / 957 capability-blocked; `guarantee_allocation_unresolved` falls 14 -> 8. Contradictory or unsupported allocations remain blocked; production seed remains fail-closed.
- Receipt SHA-256: `66bee96017e4bf7974c58a263aa74ba3a3acfdeab318a87afe2cacc025135c35`; V14 SHA-256: `d4ddc42eff815c4267c9d74c7293037b3c0c9d6b6aab61f2f0c90d2735c0541a`.

### 2026-10-22 - R2A contract acquisition V15
- Froze `udfa-guarantee-allocation-recovery-v5.json` from contemporaneous Jets/Broncos UDFA tables and exact-cross-checked against frozen Spotrac aggregate/signing evidence. Mory Bamba, Caullin Lacy, and Luke Basso advance; exactly three rows change.
- The same receipt freezes contradictory Bears/Buccaneers/Lions table evidence for the five remaining guarantee-allocation cases. Those rows stay source-blocked rather than choosing a convenient source. Guarantee allocation is therefore reduced to five explicit evidence conflicts, not five unsearched gaps.
- V15 = 2,927 total / 1,480 ready / 490 source-blocked / 957 capability-blocked; `guarantee_allocation_unresolved` = 5; production seed remains fail-closed. Receipt SHA-256: `bf699e8efcbeb20c591801b3758882c588bfeeb397328fe3b83307a991d9fca2`; V15 SHA-256: `3f7db83044955182cfc4842006bb2d2012a89d4d26379c5bf5110847c4919b29`.

### 2026-10-22 - R2A V15 source-blocker topology
- Froze `contract-source-blocker-topology-v15.json` against authoritative V15 SHA-256 `3f7db83044955182cfc4842006bb2d2012a89d4d26379c5bf5110847c4919b29`. The receipt partitions all 490 source-blocked rows without changing any player classification or contract fact.
- The next source lanes are now measured exactly: 226 pure `current_season_economics_missing`, 36 pure post-cutoff rewinds, 69 historical-source-missing, and five frozen guarantee evidence conflicts. Overlap populations are 93 economics+mismatch, 26 economics+mismatch+rewind, 23 mismatch+rewind, and 12 economics+rewind.
- This is prioritization/provenance evidence only; V15 remains authoritative and production seeding remains fail-closed. The pure 226 economics population is the highest-value independent acquisition lane before capability work is allowed to absorb source uncertainty.

### 2026-10-22 - R2A contract acquisition V16
- Froze `titans-udfa-contract-recovery-v1.json` from the contemporaneous May 21 Titans UDFA guarantee table (compiled from Over The Cap) plus SHA-256-pinned Spotrac signed-contract fingerprints. Only immutable original signed terms are cross-checked from current Spotrac pages; post-cutoff waivers, practice-squad moves, later teams, earnings, and current cap state are explicitly ignored.
- Hank Beatty, Sean Brown, Bishop Fitzgerald, and Aamil Wagner advance from the pure `current_season_economics_missing` lane. The recovery uses the same 2026 UDFA CBA-floor salary reconstruction already accepted by `spotrac-udfa-recovery.json`, now with exact published signing/base-guarantee splits. Exactly four audit rows change.
- V16 = 2,927 total / 1,484 ready / 486 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 357 -> 353; production seed remains fail-closed. Recovery SHA-256: `2f713aa3253b3d0322dfa4aaea71488756bbc77e99bc2d170668c3cc14cdfd23`; V16 SHA-256: `97af2557fd4d6b27497827a26cf16cf8624e2eed787463f4dd31406c936dc96c`.
- `contract-source-blocker-topology-v16.json` pins V16 and partitions all 486 source blockers. The pure economics lane is now 222; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five, and all overlap buckets are unchanged. Topology SHA-256: `e37eaf03cce1348acf130e2422372404f4f3407691b392db03c31f1a586a5adf`.


### 2026-10-22 - R2A contract acquisition V17
- Froze `chiefs-udfa-contract-recovery-v1.json` for the fourteen remaining Kansas City pure `current_season_economics_missing` rookie rows. The receipt combines the contemporaneous May 22 Chiefs UDFA guarantee table (compiled from Over The Cap), the Chiefs' official May 1 signed-UDFA class page, and a frozen Spotrac 2026 UDFA aggregate fingerprint. Later roster movement/current cap state is excluded; the same accepted 2026 UDFA CBA-floor salary/proration reconstruction is reused.
- Vincent Anthony, Wesley Bissainthe, Cole Brevard, Omari Evans, Amari McNeill, Pete Nygra, Jaydn Ott, D'Arco Perkins-McAllister, DeShon Singleton, E.J. Smith, Zelmar Vedder, Jacob De Jesus, Anthony Dunn, and Xavier Loyd advance. Exactly fourteen V16 audit rows change, all from source-blocked only on `current_season_economics_missing` to ready.
- V17 = 2,927 total / 1,498 ready / 472 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 353 -> 339; production seed remains fail-closed. Recovery SHA-256: `49ed9ed6c4ffc0c15a150047c37c1f6fa340b085416b7b3b6a1f8a92da977210`; V17 SHA-256: `19846e99d7220b0f6669b1ff1f6852f7abbad3a1cd7f827321195652e520b794`.
- Frozen source SHA-256 values: NFLTradeRumors Chiefs table `5bb7c602748d4c5d0c904bfab3c8c8c08c5d360fb4462a194d76dab524099fd9`; Chiefs official signed-UDFA class `27c7536bbf3edfee5db6dea4d9265479c7ed7ecf77cdf80b21f2853f44bbd479`; Spotrac 2026 UDFA aggregate `47679275621fa71b1478dcc4055896ef6fac4ef788c14ebedc118b7d2ae59b2e`.
- `contract-source-blocker-topology-v17.json` pins V17 and partitions all 472 source blockers. The pure economics lane is now 208; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five, and all overlap buckets are unchanged. Topology SHA-256: `8bafa27e55091e6bd22d6161949fce7d5180e1bcfa295e3c48f1db4f6a8f483f`.
- TDD/verification: V17 receipt RED on missing V17 audit, then GREEN; topology RED on missing V17 topology, then GREEN; focused V17 = 2 files / 3 tests; full reference-data regression = 46 files / 257 tests; root workspace typecheck exited 0. Final formatting/diff/staged-diff gates are required again after this ledger append before commit.

### 2026-10-23 - R2A contract acquisition V18
- Froze `chargers-contract-recovery-v1.json` for the thirteen remaining Los Angeles Chargers pure `current_season_economics_missing` rookie rows. Twelve UDFA contracts use the contemporaneous 2026 guarantee table with the already-accepted CBA-floor reconstruction; first-round pick Akheem Mesidor is kept structurally separate and uses exact frozen Over The Cap drafted-rookie economics, including four-year fully guaranteed value, signing-bonus proration, roster bonuses, cap charges, and cash flow. No UDFA assumptions are applied to Mesidor.
- Exactly thirteen V17 audit rows advance from source-blocked only on `current_season_economics_missing` to ready. V18 = 2,927 total / 1,511 ready / 459 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 339 -> 326; production seed remains fail-closed. Recovery SHA-256: `a9c12b4a70844f980c4e9bbb5c5101eae94c67b710fd77275e170892b598e28f`; V18 SHA-256: `38c346c8a1c431bd6e58b7a7bdfa88e52a700b17dbb955c0c7c5724faaaba9e7`.
- Frozen source SHA-256 values: 2026 UDFA guarantee table `6c04c2a10ea073019c5151c4f4aa45ddef94a38a9eeec795bd9aa7e0a938cbbd`; Over The Cap Akheem Mesidor contract page `49ad672ad145be82a679e7cf29dc61b2738a1f9a42f0d30769eb7704f4819d21`.
- `contract-source-blocker-topology-v18.json` partitions all 459 source blockers. The pure economics lane is now 195; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five, and overlap buckets are unchanged. Topology SHA-256: `2e28472991b761ec3d822f4bc3ae6518dec2e70058001f7a4f8ecebf52b053a5`.
- TDD/verification: receipt RED was observed before V18 artifacts existed; topology RED then exposed the initial wrong topology key/reason mapping and was fixed without weakening the contract. Fresh final reference-data regression = 48 files / 259 tests green; root workspace typecheck exited 0; Prettier reported all five V18 files unchanged. Final diff/staged-diff gates are required again after this ledger append before commit.

### 2026-10-23 - R2A contract acquisition V19
- Froze `raiders-contract-recovery-v1.json` for the fourteen remaining Las Vegas pure `current_season_economics_missing` rookie rows. Thirteen UDFA contracts use the frozen contemporaneous 2026 guarantee table, cross-checked against the frozen Spotrac 2026 UDFA aggregate, with the already-accepted CBA-floor salary/proration reconstruction. First-overall pick Fernando Mendoza is kept structurally separate and uses exact frozen Over The Cap drafted-rookie economics: four years / $57,270,598 fully guaranteed, $38,111,344 signing bonus, exact annual roster bonuses, cap charges, guarantees, and cash flow. No UDFA assumptions are applied to Mendoza.
- Exactly fourteen V18 audit rows advance from source-blocked only on `current_season_economics_missing` to ready. V19 = 2,927 total / 1,525 ready / 445 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 326 -> 312; production seed remains fail-closed. Recovery SHA-256: `66b0d4f3fc7c20146ae3c0687dd3fe360c09d26905cf853f3415531fee1cab85`; V19 SHA-256: `bea55220c03710ada72e50018145561bfb0696a6c5b3338645f2cb1d9c20e629`.
- Frozen source SHA-256 values: 2026 NFLTradeRumors UDFA guarantee table `6c04c2a10ea073019c5151c4f4aa45ddef94a38a9eeec795bd9aa7e0a938cbbd`; Spotrac 2026 UDFA aggregate `47679275621fa71b1478dcc4055896ef6fac4ef788c14ebedc118b7d2ae59b2e`; Over The Cap Fernando Mendoza contract page `91741ab621440427de76786c3ced056c57c558da1da5e5ad8ba4e69e1188f899`.
- `contract-source-blocker-topology-v19.json` partitions all 445 source blockers. The pure economics lane is now 181; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five, and overlap buckets are unchanged. Topology SHA-256: `f9382c414621cb84964fc3451e7e18c1dac67dd64295fdeba37e84ca358afac9`.
- TDD/verification: V19 receipt RED was observed on the absent V19 audit before implementation; focused V19 is 2 files / 2 tests green; full reference-data regression is 50 files / 261 tests green; root workspace typecheck exited 0. Prettier corrected only V19 formatting and focused tests remained green; final diff/staged-diff gates are required after this ledger append before commit.

### 2026-10-23 - R2A contract acquisition V20
- Froze `vikings-contract-recovery-v1.json` for eight evidence-clean Minnesota pure `current_season_economics_missing` rookie rows. Dillon Bell, Tomas Rimac, Cam'Ron Stewart, Arden Walker, Bangally Kamara, Smith Vilbert, Trayvon Rudolph, and Terrill Davis advance using frozen contemporaneous guarantee/aggregate evidence plus the accepted 2026 UDFA CBA-floor reconstruction. Tyreek Chappell and Da'Veawn Armstead remain blocked because the frozen Spotrac aggregate conflicts with the contemporaneous Vikings guarantee table; Michael Briscoe and Gavin Gerhardt remain blocked because sufficient original signed-contract economics are not frozen. No convenient source is selected across a contradiction.
- Exactly eight V19 audit rows advance to ready. V20 = 2,927 total / 1,533 ready / 437 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 312 -> 304; production seed remains fail-closed. Recovery SHA-256: `47b35916d3363faa8103a504ef796b90ee85b2d0631f6ab19bf553e51a86cbcf`; V20 SHA-256: `c9be1a253aed1d8ff7684a28f3107e49ccf3714db3a198386ab7400389b293e7`.
- Frozen source SHA-256 values: NFLTradeRumors Vikings guarantee table `aad81405383af64041ce1f89c15c5c606696acb771abb3ee3f029deb18194d11`; Spotrac 2026 UDFA aggregate `47679275621fa71b1478dcc4055896ef6fac4ef788c14ebedc118b7d2ae59b2e`.
- `contract-source-blocker-topology-v20.json` partitions all 437 source blockers. The pure economics lane is now 173; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five, and overlap buckets are unchanged. Topology SHA-256: `5f8592ab983a236d5ec66c2cb8b778338f660a551e7f7e2f479c1fe82f8a0e4c`.
- TDD/verification: V20 receipt RED was observed on the absent V20 audit; topology RED was observed on the absent V20 topology. Focused V20 = 2 files / 2 tests green; full reference-data regression = 52 files / 263 tests green; root workspace typecheck exited 0. Final formatting/diff/staged-diff gates are required after this ledger append before commit.

### 2026-10-23 - R2A contract acquisition V21
- Froze `broncos-contract-recovery-v1.json` for eight evidence-clean Denver pure `current_season_economics_missing` rookie rows: Brent Austin, Kolbe Katsis, Dane Key, Joseph Manjack, Dasan McCullough, Parker Robertson, Cam Ross, and Taurean York. The contemporaneous May 22 Broncos guarantee table is SHA-256 pinned and cross-checked against the frozen Spotrac 2026 UDFA aggregate; the already-accepted 2026 UDFA CBA-floor salary/proration reconstruction is reused. Tyler Miller remains blocked because the frozen sources conflict; drafted rookies and older contracts are not forced through this receipt.
- Exactly eight V20 audit rows advance to ready. V21 = 2,927 total / 1,541 ready / 429 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 304 -> 296; production seed remains fail-closed. Recovery SHA-256: `d4d1ade04e8d113ff46cf3a9fe7db78f4ff5f02b88fb4e1add5e86483fdbbefb`; V21 SHA-256: `065e5d4480a0319b982cb87404d83e0948dff00992d67204e8bb79543fa49b6c`.
- Frozen source SHA-256 values: NFLTradeRumors Broncos guarantee table `c37d51c375db01a123b340373a05c695667a301a0ffbe77f9e62c97f928dc8ee`; Spotrac 2026 UDFA aggregate `47679275621fa71b1478dcc4055896ef6fac4ef788c14ebedc118b7d2ae59b2e`.
- `contract-source-blocker-topology-v21.json` partitions all 429 source blockers. The pure economics lane is now 165; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five, and overlap buckets are unchanged. Topology SHA-256: `9ffb8ea54d2bac8e9f08e94c9ee764ec618ee25072475c461e8a94941d6fdf8c`.
- TDD/verification: V21 receipt RED was inherited from the prior run on absent V21 artifacts. Focused V21 = 2 files / 2 tests green; full reference-data regression = 54 files / 265 tests green; root workspace typecheck exited 0. An attempted Corepack pnpm invocation failed before tests because it tried to resolve private workspace packages from npm; the generated workspace file was immediately removed and verification used the repository-local Vitest binary instead. Final Prettier/diff/staged-diff gates are required after this ledger append before commit.


### 2026-10-23 - R2A contract acquisition V22
- Froze `rams-contract-recovery-v1.json` for the two Los Angeles Rams pure `current_season_economics_missing` rookie rows whose frozen contemporaneous NFLTradeRumors guarantee table and Spotrac 2026 UDFA aggregate agree: Al'Zillion Hamilton and Bryce Henderson. Contradictory or otherwise unsupported Rams rows remain blocked; no convenient source is selected across a contradiction.
- Exactly two V21 audit rows advance to ready. V22 = 2,927 total / 1,543 ready / 427 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 296 -> 294; production seed remains fail-closed. Recovery SHA-256: `4b5494fab6fd8bb1a196e0716da8783757cbed0200edc87fcdc1ea4f423a4f66`; V22 SHA-256: `e2f529be00af34c5da170ff7515909241a167497d2d5d8e43afa8c1f8249c347`.
- Frozen source SHA-256 values: NFLTradeRumors Rams guarantee table `379d5d8968ba124e0c40af7afe57f2655abd865df0f0ab6230730295bc011d3f`; Spotrac 2026 UDFA aggregate `47679275621fa71b1478dcc4055896ef6fac4ef788c14ebedc118b7d2ae59b2e`.
- `contract-source-blocker-topology-v22.json` partitions all 427 source blockers. The pure economics lane is now 163; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five. Topology SHA-256: `226dfdb2989b38835362f2b0a664fbd478214407f1fe260422c237e4461d18f0`.
- TDD/verification: V22 receipt RED was observed on the absent V22 audit before implementation; focused V22 is 2 files / 2 tests green. Full reference-data regression = 56 files / 267 tests green; root workspace typecheck exited 0. Prettier corrected only V22 formatting; focused V22 remained 2 files / 2 tests green. Final diff/staged-diff gates are required after this ledger update before commit.

### 2026-10-23 - R2A contract acquisition V23
- Froze `colts-contract-recovery-v1.json` for the nine remaining Indianapolis pure `current_season_economics_missing` rookie rows. Seven rows use the contemporaneous May 21 Colts guarantee table for exact total/signing/base splits; Anderson Castle and Josh Kreutz advance only because the already-frozen Spotrac 2026 UDFA aggregate identifies both as Indianapolis three-year $3.1M UDFAs with zero signing bonus and zero practical guarantee. No drafted-rookie assumptions or later roster state are used.
- Exactly nine V22 audit rows advance to ready. V23 = 2,927 total / 1,552 ready / 418 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 294 -> 285; production seed remains fail-closed. Recovery SHA-256: `69b057b19d079941aac9b168a04970250799f06883e9e34e45cecdaa406f9199`; V23 SHA-256: `d3adff34629d913e87e9479580c82b2538f6d8c495dc61d1f668302c9d286fdd`.
- Frozen source SHA-256 values: NFLTradeRumors Colts guarantee table `68978f101467154e23e6ef21cb1e1a07393740276a16cc5e1330eef918f38ef9`; Spotrac 2026 UDFA aggregate `47679275621fa71b1478dcc4055896ef6fac4ef788c14ebedc118b7d2ae59b2e`.
- `contract-source-blocker-topology-v23.json` partitions all 418 source blockers. The pure economics lane is now 154; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five, and all overlap buckets remain unchanged. Topology SHA-256: `5d198338a94b7415588c2be10820cc930706300aa99086297bf88ed10fdf1d52`.
- TDD/verification: V23 receipt RED was observed on the absent V23 audit; topology RED was observed on the absent V23 topology. Focused V23 = 2 files / 3 tests green; full reference-data regression = 58 files / 270 tests green; root workspace typecheck exited 0. Final Prettier/diff/staged-diff gates are run after this ledger append before commit.

### 2026-10-23 - R2A contract acquisition V24
- Froze `jaguars-contract-recovery-v1.json` for all nine remaining Jacksonville pure `current_season_economics_missing` rookie rows. The contemporaneous May 21 Jaguars guarantee table supplies exact total/signing/base guarantee splits for every row and the frozen Spotrac 2026 UDFA aggregate independently agrees on the immutable aggregate/signing fingerprints, including Trebor Pe?a under the accented source spelling. All nine are standard three-year 2026 UDFAs; no later roster movement or current cap state is used.
- Exactly nine V23 audit rows advance to ready. V24 = 2,927 total / 1,561 ready / 409 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 285 -> 276; production seed remains fail-closed. Recovery SHA-256: `702d01f244ec923c5063aa4a371f65eae53de5bbe0c68f8d7cd267a0af5cabeb`; V24 SHA-256: `35b8e94e7834ef4fb144bf04f83aa68fbc7a040c22fb6d81fde8a330338bc002`.
- Frozen source SHA-256 values: NFLTradeRumors Jaguars guarantee table `e0bf42244f3a0b4541c40c50f9c92502f0bfbbadbf878c5d691e1aa387b6ca8c`; Spotrac 2026 UDFA aggregate `47679275621fa71b1478dcc4055896ef6fac4ef788c14ebedc118b7d2ae59b2e`.
- `contract-source-blocker-topology-v24.json` partitions all 409 source blockers. The pure economics lane is now 145; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five, and all overlap buckets remain unchanged. Topology SHA-256: `3f338a659efad3be34120a22bcef0dbe42c0969c55312ca44269b6ef0c8f1f34`.
- TDD/verification: V24 receipt RED was observed on the absent V24 audit; topology RED was observed on the absent V24 topology. Focused V24 = 2 files / 3 tests green. Final full reference-data regression, root workspace typecheck, Prettier and diff/staged-diff gates are run after this ledger append before commit.

### 2026-10-23 - R2A contract acquisition V25
- Froze `jets-contract-recovery-v1.json` for seven evidence-clean New York Jets pure `current_season_economics_missing` rookie rows. Sam Scott, Chase Curtis, Xavier Hill, Malik McClain, and Jaden Keller have agreeing contemporaneous Jets-table and frozen Spotrac aggregate fingerprints; Courtland Ford and Chase Wilson are frozen Spotrac three-year $3.1M Jets UDFAs with zero signing bonus and zero practical guarantee. D.T. Sheffield and Nathan Voorhis remain source-blocked because the May 19 Jets table reports zero economics while frozen Spotrac reports non-zero signing/guarantee economics; no convenient source is selected across those contradictions.
- Exactly seven V24 audit rows advance to ready. V25 = 2,927 total / 1,568 ready / 402 source-blocked / 957 capability-blocked; `current_season_economics_missing` falls 276 -> 269; production seed remains fail-closed. Recovery SHA-256: `8e6a7238d03941e84564964c960a105ec7723538a454c776c38aedf94f87fffe`; V25 SHA-256: `6394f41f02a0d19379f7331abd0431486501d45451c7ae644602fe9584c4917f`.
- Frozen source SHA-256 values: NFLTradeRumors Jets guarantee table `06dd3db10d4a68a9328de07c027221e101f359609afe2a442e0dcfa784936652`; Spotrac 2026 UDFA aggregate `47679275621fa71b1478dcc4055896ef6fac4ef788c14ebedc118b7d2ae59b2e`.
- `contract-source-blocker-topology-v25.json` partitions all 402 source blockers. The pure economics lane is now 138; pure post-cutoff rewinds remain 36, historical-source-missing remains 69, guarantee evidence conflicts remain five, and the overlap buckets remain unchanged. Topology SHA-256: `4a19eb8ef14156b4c9412783d92ce57aeb92e77e886cce6a0e4b79cd7665dd5f`.
- TDD/verification: V25 receipt RED was observed on the absent V25 audit; topology RED was observed on the absent V25 topology. Focused V25 = 2 files / 3 tests green. Final full reference-data regression, root workspace typecheck, Prettier and diff/staged-diff gates are run after this ledger append before commit.
