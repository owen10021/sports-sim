# Sport Sim Recovery R1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the generic Package F product shell with a football-native, human-sounding, performant iPhone experience for launch/onboarding, Today, Team roster, player profiles and the initial Career surface, while preserving the authoritative simulation and every Package G invariant.

**Architecture:** R1 is a product-layer recovery over the existing `ProductApi`. It introduces a small football presentation vocabulary, a new four-tab shell (`Today / Team / League / Career`), compact reusable football-native components, and read-only models that reorganize existing knowledge-safe data without inventing football truth. Existing Front Office routes remain functional but move behind Team/Today navigation; Package G simulation code is not modified by R1 except where a failing regression proves an accidental dependency.

**Tech Stack:** React Native / Expo Router / TypeScript / Vitest / existing `@sport-sim/sim-core` knowledge-safe read models / Figma reference file `Sport Sim Product Redesign Lab` (`khZWs9WKopmegkKQ0eJCE7`).

**Spec:** `docs/superpowers/specs/2026-10-19-sport-sim-product-recovery-design.md`

## Global Constraints

- One `FootballWorld`, one `WorldKernel`, one football resolver; R1 does not create authoritative state.
- UI/routes may consume only `ProductApi` and existing knowledge-safe read models; no kernel, persistence or hidden-truth reach-through.
- Football nouns first; no player-facing software/debug language, raw enum strings, `synthetic`, universal OVR/potential, trade-value oracle or hidden offer score.
- Club identity, date/phase and relevant stakes should anchor important screens without inventing unavailable facts.
- Help is optional/contextual; if a paragraph is needed to explain the main screen, redesign the screen.
- Uncertainty must name the legitimate evidence state rather than pretending certainty or displaying empty counters.
- `onScroll` must not drive React state every frame; navigation memory is committed only at controlled boundaries.
- Accessibility remains mandatory: 44pt touch targets, Dynamic Type, VoiceOver semantics, non-color-only states, Reduce Motion.
- Figma is a visual reference only. Before implementing its frames, load `figma-design-to-code` guidance and call `get_design_context` for the chosen frame(s); adapt to existing React Native components rather than copying generated web code.
- No new runtime dependency is allowed unless a task proves the existing stack cannot satisfy its requirement and the user explicitly approves the dependency.

## Review Focus

1. **Empty/quiet first day:** Today must still feel intentional when no authoritative decision exists; it may guide investigation using real schedule/roster/market facts but must not fabricate a crisis.
2. **Unknown/limited information:** roster/profile labels must distinguish "not known," "no concern recorded," and "cleared/full go" without collapsing them into fake certainty.
3. **Long names / Dynamic Type:** mastheads, roster rows, profile headings and tab labels must remain readable without clipping or horizontal overflow.
4. **Navigation restoration under fast use:** filtering, scrolling, opening a player, switching tabs and returning must restore context without scroll feedback loops or stale filters.
5. **Legacy route reachability:** removing Front Office/Command from the visible tab bar must not orphan trade, contract, FA, scouting, draft, staff, organization or diagnostics routes.

---

## File Structure

### Presentation primitives

- Create `apps/mobile/src/design/footballLanguage.ts` - pure role/status/copy helpers; no React or sim imports.
- Create `apps/mobile/src/design/ProductThemeProvider.tsx` - selected-club presentation theme bridge.
- Modify `apps/mobile/src/product/productCareerConfig.ts` - presentation-only abbreviation and club colors.
- Modify `apps/mobile/app/_layout.tsx` - mount the product theme inside `ProductProvider`.
- Create `apps/mobile/src/design/components/ClubMasthead.tsx` - compact club/date/context header.
- Create `apps/mobile/src/design/components/FootballSection.tsx` - restrained uppercase section label + optional action/detail.
- Create `apps/mobile/src/design/components/StatStrip.tsx` - compact key-value strip for record/cap/picks/role facts.
- Create `apps/mobile/src/design/components/FilterChip.tsx` - compact accessible selectable filter used by roster.
- Modify `apps/mobile/src/design/tokens.ts`, `Txt.tsx`, `Screen.tsx`, `teamTheme.ts` only as required by the approved R1 visual language.

### Shell / Today / Career

- Create `apps/mobile/app/(tabs)/today/_layout.tsx` and `index.tsx`.
- Create `apps/mobile/src/screens/TodayScreen.tsx` and `todayModel.ts`.
- Create `apps/mobile/app/(tabs)/career/_layout.tsx` and `index.tsx`.
- Create `apps/mobile/src/career/careerModel.ts` and `CareerScreen.tsx`.
- Modify `apps/mobile/app/(tabs)/_layout.tsx`, `app/index.tsx`, and compatibility routes so old `/command` and Front Office URLs remain reachable but are not permanent tabs.

### Onboarding

- Modify `apps/mobile/src/onboarding/WelcomeFlow.tsx` and `onboardingModel.ts` to remove marketing/tutorial prose and move new users rapidly into club choice and the real Today surface.

### Team

- Create `apps/mobile/src/team/RosterRow.tsx` and `RosterHeader.tsx`.
- Modify `apps/mobile/app/(tabs)/team/index.tsx`, `src/team/TeamAreaNav.tsx`, `src/team/rosterController.ts`, and `src/team/playerPresenter.ts`.
- Rewrite `apps/mobile/app/(tabs)/team/player/[playerId].tsx` around football sections and named evidence.

### Tests / evidence

- Create `apps/mobile/test/productLanguage.test.ts`, `productRecoveryShell.test.ts`, `todayModel.test.ts`, `careerModel.test.ts`, and `rosterPerformance.test.ts`.
- Extend existing `shellStructure.test.ts`, `teamTheme.test.ts`, `onboardingModel.test.ts`, `rosterController.test.ts`, accessibility tests and projection/performance tests; migrate superseded Command Center coverage into `todayModel.test.ts`.
- Create `docs/release/RECOVERY_R1_ACCEPTANCE.md` and `evidence/recovery-r1/iphone-run.md` only during final acceptance.

---

### Task 1: Lock the football presentation vocabulary and visual primitives

**Files:**

- Create `apps/mobile/src/design/footballLanguage.ts` - pure role/status/copy helpers; no React or sim imports.
- Create `apps/mobile/src/design/components/ClubMasthead.tsx` - compact club/date/context header.
- Create `apps/mobile/src/design/components/FootballSection.tsx` - restrained uppercase section label + optional action/detail.
- Create `apps/mobile/src/design/components/StatStrip.tsx` - compact key-value strip for record/cap/picks/role facts.
- Create `apps/mobile/src/design/components/FilterChip.tsx` - compact accessible selectable filter used by roster.
- Modify: `apps/mobile/src/design/tokens.ts`
- Create: `apps/mobile/src/design/ProductThemeProvider.tsx`
- Modify: `apps/mobile/src/product/productCareerConfig.ts`
- Modify: `apps/mobile/app/_layout.tsx`
- Modify: `apps/mobile/src/design/components/Txt.tsx`
- Test: `apps/mobile/test/productLanguage.test.ts`
- Test: `apps/mobile/test/teamTheme.test.ts`

**Interfaces:**

- Produces: `roleLabel(role: string): string`, `rosterStatusLabel(status: string | null): string`, `footballDisplayName(name: string): string`, `footballWords(value: string): string`.
- Existing `playerPresenter.availabilityPresentation()` remains the typed owner of `PackageFAvailability` wording and is updated to use the R1 vocabulary.
- `PlayableFranchise` gains `abbreviation: string` and `colors: TeamIdentityColors`; Northfield uses `NFD`, primary `#E3B93C`, secondary `#6B8F71`; Southport uses `SPT`, primary `#6FB3F2`, secondary `#A9C6DF`.
- `ProductThemeProvider` derives the selected club theme from those presentation-only fields; before setup it uses `DEFAULT_THEME`.
- Produces reusable visual components with no authoritative imports: `ClubMasthead`, `FootballSection`, `StatStrip`, `FilterChip`.

- [ ] **Step 1: Load the Figma design-to-code guidance and read design context for `Direction A - Broadcast Front Office` (`1:4`), `Direction B - Personnel Binder` (`1:34`) and `Design rules` (`1:113`) from file `khZWs9WKopmegkKQ0eJCE7`.**

- [ ] **Step 2: Write failing language/theme tests.** Assert at minimum: `defensive_line -> DL`, `offensive_line -> OL`, `running_back -> RB`, `wide_receiver -> WR`, `practice_squad -> Practice squad`; `playerPresenter.availabilityPresentation()` maps `no_known_concern -> No designation` and `full -> Full go`; `footballDisplayName("Beck Hartwell (synthetic)") -> "Beck Hartwell"`; no player-facing helper output contains underscores; selecting Northfield versus Southport produces distinct readable accents while pre-setup uses `DEFAULT_THEME`.

- [ ] **Step 3: Write failing structural/design tests.** Assert R1 primitives use 44pt minimum touch targets, all colors originate from tokens/theme, type sizes remain Dynamic-Type-safe, the old 40pt `display` style is not used as a default page title, and identity-name components do not hard-force a single clipped line for 30+ character club/player names.

- [ ] **Step 4: Run targeted tests and verify RED for missing R1 helpers/components.**

- [ ] **Step 5: Implement the pure vocabulary, club identity wiring and compact primitives.** Add presentation-only abbreviation/colors to `PlayableFranchise`, feed them through `ProductThemeProvider`, keep the structural palette dark/football-native, reduce oversized typography, add one compact overline style if needed, and preserve WCAG contrast tests.

- [ ] **Step 6: Run `npm.cmd test --workspace apps/mobile -- productLanguage.test.ts teamTheme.test.ts shellStructure.test.ts` and `npm.cmd run typecheck --workspaces --if-present`.** Expected: PASS.

- [ ] **Step 7: Commit `feat(recovery-r1): add football presentation system`.**

---

### Task 2: Replace the permanent shell with Today / Team / League / Career

**Files:**

- Create: `apps/mobile/app/(tabs)/today/_layout.tsx`
- Create: `apps/mobile/app/(tabs)/today/index.tsx`
- Create: `apps/mobile/app/(tabs)/career/_layout.tsx`
- Create: `apps/mobile/app/(tabs)/career/index.tsx`
- Modify: `apps/mobile/app/(tabs)/_layout.tsx`
- Modify: `apps/mobile/app/index.tsx`
- Modify: `apps/mobile/app/(tabs)/command/index.tsx`
- Test: `apps/mobile/test/productRecoveryShell.test.ts`
- Modify test: `apps/mobile/test/shellStructure.test.ts`

**Interfaces:**

- Visible tabs, in order: `today`, `team`, `league`, `career` with labels `Today`, `Team`, `League`, `Career`.
- `/command` remains a compatibility redirect to `/today`.
- `front-office` stays routeable but hidden from tab bar (`href: null` or equivalent Expo Router-supported hidden-tab configuration).

- [ ] **Step 1: Write RED shell tests** for exact visible tab order, HOME `/today`, hidden-but-reachable Front Office, `/command` compatibility redirect, and developer diagnostics still absent from the production tab bar.

- [ ] **Step 2: Run the shell tests and verify failure against the existing Command/Front Office shell.**

- [ ] **Step 3: Implement the new shell and route compatibility without moving authoritative code.**

- [ ] **Step 4: Run shell, route-boundary and typecheck tests.** Expected: no route may import kernel/persistence/hidden truth.

- [ ] **Step 5: Export iOS once (`npm.cmd run export:ios --workspace apps/mobile` or the repository's canonical iOS export gate) to catch Expo Router structure failures.**

- [ ] **Step 6: Commit `feat(recovery-r1): replace product navigation shell`.**

---

### Task 3: Build a football-native Today model from existing truth

**Files:**

- Create: `apps/mobile/src/screens/todayModel.ts`
- Create: `apps/mobile/src/screens/TodayScreen.tsx`
- Modify: `apps/mobile/app/(tabs)/today/index.tsx`
- Delete after migration if no import remains: `apps/mobile/src/screens/commandCenterModel.ts`, `apps/mobile/src/screens/CommandScreen.tsx`
- Test: `apps/mobile/test/todayModel.test.ts`
- Delete after coverage migration: `apps/mobile/test/commandCenterModel.test.ts`

**Interfaces:**

- `buildTodayModel(commandCenter, briefing, directory, roster, context): TodayModel` is pure and knowledge-safe.
- `TodayModel` exposes: `masthead`, `primarySituation`, `onDeck`, `leaguePulse`, `quietState`, and legitimate route intents only; no invented decision/action.

- [ ] **Step 1: Write RED model tests** covering a due proposal, game day, recent result, league result, unknown opponent, and a completely quiet first day.

- [ ] **Step 2: Pin the quiet-state contract:** when no decision exists, the model must say the club is clear and direct the player toward real roster/market investigation or the real next checkpoint; it must not invent an injury, QB controversy, owner demand, rumor or deadline.

- [ ] **Step 3: Implement `buildTodayModel` using only existing ProductApi read models.** Priority is real `needsYou`, then recent meaningful change, then real next boundary/roster context.

- [ ] **Step 4: Implement `TodayScreen` with `ClubMasthead`, one dominant primary situation, compact On Deck rows and League Pulse.** Remove `Needs you / What changed / What's next / Help and status` dashboard stacking.

- [ ] **Step 5: Keep Continue authoritative and unchanged.** `TodayScreen` may call only existing `product.continue()` or existing route actions.

- [ ] **Step 6: Run Today/Command Center/product Continue tests and typecheck.**

- [ ] **Step 7: Remove the superseded Command screen/model once import search proves they are unused, so stale AI-jank copy cannot remain as a reachable production surface.**

- [ ] **Step 8: Commit `feat(recovery-r1): rebuild today experience`.**

---

### Task 4: Replace tutorial-marketing onboarding with a fast football start

**Files:**

- Modify: `apps/mobile/src/onboarding/WelcomeFlow.tsx`
- Modify: `apps/mobile/src/onboarding/onboardingModel.ts`
- Modify: `apps/mobile/test/onboardingModel.test.ts`
- Modify: `apps/mobile/test/productRecoveryShell.test.ts`

**Interfaces:**

- Keep Islaria sting and stored guidance/gamecast/motion preferences.
- New first-launch path: sting -> concise identity/start screen -> guidance -> club choice -> Today.
- Remove the full `Why this game is different` marketing screen from first-launch flow.

- [ ] **Step 1: Write RED onboarding tests** for the shorter sequence and for absence of long explanatory marketing copy/player-facing `synthetic` labels.

- [ ] **Step 2: Preserve safety tests:** onboarding may call `startCareer` but never `submit`, `advance`, `continue` or any football command.

- [ ] **Step 3: Rewrite the copy around football fantasy and choices.** Copy should be short enough that no first-launch page contains a paragraph explaining deterministic architecture or hidden information.

- [ ] **Step 4: Redesign club selection using club identity and concise setup controls; development-only diagnostics may exist behind dev affordances but not inside the normal visual hierarchy.**

- [ ] **Step 5: Run onboarding, preferences, accessibility and route tests.**

- [ ] **Step 6: Run the first batched full checkpoint:** mobile tests + workspace typecheck + lint/Prettier + iOS export. Do not run full repository CI yet unless this checkpoint changes non-mobile shared code unexpectedly.

- [ ] **Step 7: Commit `feat(recovery-r1): humanize first launch`.**

---

### Task 5: Add a truthful initial Career surface without faking missing career systems

**Files:**

- Create: `apps/mobile/src/career/careerModel.ts`
- Create: `apps/mobile/src/career/CareerScreen.tsx`
- Modify: `apps/mobile/app/(tabs)/career/index.tsx`
- Test: `apps/mobile/test/careerModel.test.ts`

**Interfaces:**

- `buildCareerModel({ preferences, directory, organizationMap, historyIndex, view }): CareerModel`.
- May show only current club/role, current authority facts, sim date, season/history links and facts already exposed by ProductApi.
- Must not show owner approval, reputation, job offers, firing risk, promises, relationships or interviews until their authoritative domain packages exist.

- [ ] **Step 1: Write RED tests** for current-role facts and explicit absence of future-system language.

- [ ] **Step 2: Implement the model using existing `organizationMap()` and `historyIndex()` reads.**

- [ ] **Step 3: Build a compact Career screen with club/role header, current authority summary and historical navigation.** Empty future systems are omitted rather than shown disabled.

- [ ] **Step 4: Run Career, route-boundary, accessibility and typecheck tests.**

- [ ] **Step 5: Commit `feat(recovery-r1): add truthful career home`.**

---

### Task 6: Fix roster scroll architecture before visual polish

**Files:**

- Modify: `apps/mobile/app/(tabs)/team/index.tsx`
- Modify: `apps/mobile/src/team/rosterController.ts` only if persistence boundary helpers are useful.
- Create: `apps/mobile/test/rosterPerformance.test.ts`
- Modify: `apps/mobile/test/rosterController.test.ts`

**Interfaces:**

- Live scroll offset lives in `useRef<number>`.
- `onScroll` updates the ref only.
- Persist offset on controlled boundaries: player open, filter/sort/query change, `onScrollEndDrag`, `onMomentumScrollEnd`, route cleanup/background where practical.
- Restoration uses one imperative `scrollToOffset` path; no `contentOffset` feedback loop tied to React state.

- [ ] **Step 1: Write RED source/performance tests** proving the current route uses `setScrollOffset` in `onScroll` and `contentOffset` feedback; the new test must fail until both patterns are removed.

- [ ] **Step 2: Extend navigation-memory round-trip tests** to prove the exact offset and filters still restore after the performance change.

- [ ] **Step 3: Implement ref-based scroll memory and controlled persistence.** Do not change roster filtering semantics.

- [ ] **Step 4: Add stable callbacks/memoization needed to prevent row rerenders during gesture; do not optimize by hiding data or reducing accessibility.**

- [ ] **Step 5: Run roster controller/performance/navigation tests and typecheck.**

- [ ] **Step 6: Commit `perf(recovery-r1): remove roster scroll rerenders`.**

---

### Task 7: Rebuild the roster as a personnel-binder surface

**Files:**

- Create: `apps/mobile/src/team/RosterRow.tsx`
- Create: `apps/mobile/src/team/RosterHeader.tsx`
- Modify: `apps/mobile/app/(tabs)/team/index.tsx`
- Modify: `apps/mobile/src/team/TeamAreaNav.tsx`
- Modify: `apps/mobile/src/team/playerPresenter.ts`
- Modify: `apps/mobile/test/rosterController.test.ts`
- Modify: `apps/mobile/test/accessibilitySemantics.test.ts`

**Interfaces:**

- `RosterRow` is `memo`-safe and receives data/callback props rather than closing over the full ProductApi.
- Position labels always use football abbreviations.
- Row hierarchy: name; role/age/status; contract/availability; named staff signal only when one legitimately exists; comparison affordance remains.

- [ ] **Step 1: Write RED presentation tests** for abbreviated positions, compact status/availability wording, no raw underscores, no `0 current staff views`, and accessible spoken labels.

- [ ] **Step 2: Build the compact roster header:** club identity, count, search, position chips and secondary filters without consuming most of the first viewport.

- [ ] **Step 3: Build memoized `RosterRow` with explicit information hierarchy and existing compare/open actions.**

- [ ] **Step 4: Replace raw position/status filter labels and remove the giant `Team` title/subtitle grammar.**

- [ ] **Step 5: Preserve filter/sort/compare/back restoration exactly.**

- [ ] **Step 6: Run roster, accessibility, shell and typecheck tests.**

- [ ] **Step 7: Commit `feat(recovery-r1): rebuild roster workspace`.**

---

### Task 8: Rebuild player profiles around football evidence and people

**Files:**

- Modify: `apps/mobile/app/(tabs)/team/player/[playerId].tsx`
- Modify: `apps/mobile/src/team/playerPresenter.ts`
- Create or extend: `apps/mobile/test/productLanguage.test.ts`
- Modify: `apps/mobile/test/rosterController.test.ts`

**Interfaces:**

- Profile hierarchy: identity/availability -> current role & contract -> football -> health -> development -> named staff views/disagreement -> timeline -> legitimate actions.
- Staff evidence names the author when the read model supplies one; zero-count counters are omitted.
- `Authority Paths` becomes contextual action language; no paragraph explaining the authority system on the main profile.

- [ ] **Step 1: Write RED presenter/source tests** rejecting `GM Snapshot`, `0 current staff views`, `No resolved-game participation`, raw enums and generic `Available / Not available` as the main action copy.

- [ ] **Step 2: Implement compact profile masthead and section hierarchy using `FootballSection`/`StatStrip`/existing evidence data.**

- [ ] **Step 3: Rewrite empty states into truthful football language:** e.g. no game log yet, no current medical designation, no staff report on file, while preserving the distinction between unknown and absent.

- [ ] **Step 4: Keep all existing health/medical clearance, staff disagreement, contract, history and action data knowledge-safe and read-only.**

- [ ] **Step 5: Run profile/roster/read-model leakage tests and typecheck.**

- [ ] **Step 6: Commit `feat(recovery-r1): rebuild player profile`.**

---

### Task 9: Preserve Front Office reachability under the new shell

**Files:**

- Modify: `apps/mobile/app/(tabs)/team/index.tsx` and/or a compact Team operations launcher component.
- Modify: `apps/mobile/test/productRecoveryShell.test.ts`
- Modify: `apps/mobile/test/shellStructure.test.ts`

**Interfaces:**

- Every existing functional route remains reachable: trades, contracts, free agency, scouting, draft/war room/history, roster moves, staff, organization map.
- R1 does not redesign those workspaces; that is R2.

- [ ] **Step 1: Write RED navigation reachability tests** enumerating every Front Office destination.

- [ ] **Step 2: Add a compact football-operations launcher from Team (and contextual Today links where already warranted) without reintroducing a permanent Front Office bottom tab.**

- [ ] **Step 3: Verify no route is orphaned and no link bypasses ProductApi authority.**

- [ ] **Step 4: Run the second batched checkpoint:** mobile tests, workspace typecheck, lint/format, iOS export, Package F product parity scenario. The authoritative fingerprint/game/read-model hashes must remain unchanged by R1 presentation work.

- [ ] **Step 5: Commit `feat(recovery-r1): preserve football operations routes`.**

---

### Task 10: Add product-language and "AI-jank" regression gates

**Files:**

- Extend: `apps/mobile/test/productLanguage.test.ts`
- Extend: `apps/mobile/test/productRecoveryShell.test.ts`
- Modify selected presenters/copy only when tests expose violations.

**Interfaces:**

- A curated forbidden player-facing phrase set includes at minimum: `GM Snapshot`, `Roster decisions without hidden ratings`, `0 current staff views`, `No known concern`, normal-play `(synthetic)`, `Development build`, raw role enums, and tutorial copy that explains implementation architecture.
- Tests target player-visible string literals/presenter outputs, not internal identifiers/comments.

- [ ] **Step 1: Write the phrase/source scan and presenter-output tests.** Include an explicit mutation/proof that the scanner fails when a forbidden phrase is injected into a player-visible fixture/source sample.

- [ ] **Step 2: Sweep the R1-owned surfaces and remove remaining violations with football-native language.**

- [ ] **Step 3: Run accessibility semantics after copy changes so shorter copy does not remove useful VoiceOver context.**

- [ ] **Step 4: Run targeted mobile suite and typecheck.**

- [ ] **Step 5: Commit `test(recovery-r1): guard football product voice`.**

---

### Task 11: Physical iPhone acceptance, performance gate and evidence

**Files:**

- Create: `docs/release/RECOVERY_R1_ACCEPTANCE.md`
- Create: `evidence/recovery-r1/iphone-run.md`
- Modify production code only for defects discovered by acceptance, each with a RED test first.

**Interfaces:**

- Acceptance build runs from the R1 branch/worktree and retains existing Package F/G diagnostics.
- Friends-beta blocker categories: visual identity, player-facing voice, broken route, inaccessible action, scroll jank, stale navigation state, authoritative parity drift, crash/recovery failure.

- [ ] **Step 1: Fresh automated gate before phone testing:** targeted R1 suite + all mobile tests + workspace typecheck + lint + Prettier + `git diff --check` + iOS export.

- [ ] **Step 2: Re-run Package A-F goldens/Hermes parity required by the existing CI contract.** R1 must not update any authoritative expected result merely for visual changes.

- [ ] **Step 3: On physical iPhone test first launch:** Islaria, concise onboarding, guidance, club choice, Today. Record screenshots and any perceived hitch/jank.

- [ ] **Step 4: Test Today/Team/Career/League navigation and every Front Office launcher destination.** Back must restore context.

- [ ] **Step 5: Roster torture:** rapidly flick long list, change filters, open/back repeatedly, compare two players, background/reopen. Record whether scrolling feels native and capture any JS/UI frame-drop instrumentation available in the current Expo/dev build.

- [ ] **Step 6: Player profile acceptance:** long name, health state, development evidence, disagreement, contract/history, VoiceOver linear read.

- [ ] **Step 7: Reduce Motion + Dynamic Type/VoiceOver pass.** No critical action may depend on color, animation or visual position alone.

- [ ] **Step 8: Verify product parity again after any acceptance fixes.** Score, stats, injuries, play ledger, RNG/event chain and Package F read-model hash must remain unchanged unless a separately approved authoritative change occurred.

- [ ] **Step 9: Run final `npm.cmd run ci` and capture exact result.**

- [ ] **Step 10: Write acceptance/evidence with device/build/commit, screenshots observed, performance observations, accessibility pass, known deferrals and exact R2/R3 boundaries.**

- [ ] **Step 11: Request whole-branch review, address findings with RED tests, rerun affected gates, then commit `evidence(recovery-r1): record product recovery acceptance` and push only after verification.**

---

## CI / Verification Cadence

- Every task: RED test -> minimal implementation -> targeted tests -> workspace typecheck -> diff review -> commit.
- After Task 4: batched mobile checkpoint + iOS export.
- After Task 9: batched mobile checkpoint + Package F product parity + iOS export.
- Task 11: full repository CI and physical-iPhone acceptance.
- Do not rerun full repository CI after ordinary copy/style edits unless they touch shared sim packages or reveal a parity concern.
- Any authoritative fingerprint/game/RNG/read-model drift during R1 is a stop condition and requires design review; do not update goldens to make it green.

## Definition of Done

R1 is done only when:

1. the permanent iPhone shell is `Today / Team / League / Career`;
2. first launch no longer reads like product marketing/documentation;
3. Today visibly anchors the player in a football organization and never invents work;
4. the roster feels native under aggressive physical-device scrolling and restores context;
5. roster/player copy uses football language and no raw enum/debug/synthetic strings;
6. player profile presents legitimate evidence, named staff views and uncertainty without fake precision;
7. all existing Front Office functionality remains reachable;
8. Career shows only currently legitimate facts, with future owner/job/agent systems absent rather than faked;
9. accessibility and Reduce Motion remain intact;
10. Package F/G authoritative parity is unchanged;
11. full CI is green and the physical iPhone evidence is recorded.
