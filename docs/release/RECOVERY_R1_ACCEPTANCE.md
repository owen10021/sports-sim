# Recovery R1 Functional Checkpoint

**Status:** FUNCTIONAL CHECKPOINT READY; visual/art acceptance explicitly rejected and deferred
**Branch:** `package-g-implementation`
**Candidate base:** `55b5adbfdf569d2302eca545ab929e280876ab36` plus the reviewed R1 working-tree diff
**Date:** 2026-10-20

## What R1 proves

R1 replaces the generic Package F shell with a football-native first-hour product layer while preserving the authoritative simulation. It owns launch/onboarding, Today, Team, player dossier presentation, League/Career shell language, Front Office reachability, roster performance, accessibility contracts, and visual-regression coverage. It does not invent the later owner/career/people/generated-universe domains.

This checkpoint is deliberately **not** a claim that the visual product is finished. The native iPhone run proved that the candidate launches, but the user's direct art-direction verdict was negative: the app still reads too much like AI-generated software, lacks models/imagery and richer football identity, and is not accepted as final production presentation. That criticism is preserved as required downstream work rather than papered over with another shell-only polish loop.

## Automated verification

Final post-review canonical CI completed with `FINAL_EXIT_CODE=0`:

- 202/202 test files passed.
- 1803/1803 tests passed.
- ESLint passed.
- Prettier passed.
- Package A/B/C/D/E/F goldens matched.
- Hermes D/E/F matched.
- iOS Expo export completed (`1416 modules`, `Exported: dist`).
- Package F remained frozen at read-model hash `2618b0374451e081d8275738b022c58b1008973cf1791ea4513fb6477d92ca39`.
- Accepted game identity remained Northfield 7, Southport 33, 150 plays, ledger hash `960e6688b497790c2ddb6cd5f77fa95d5eac74b3865c71e0d89e322accb2b152`.

The final review found and repaired a real Dynamic Type defect: critical identity/tab text still used hard one-line truncation. A RED accessibility contract reproduced it before the roster player name, player-profile headline, and League primary tabs were repaired. Mobile validation after that repair passed 54/54 files and 471/471 tests, mobile typecheck passed, deterministic Playwright first-hour visual QA passed, Package F frozen parity held, and `git diff --check` passed.

Visual QA runs at a 390x844 iPhone-class viewport through the same ProductSession/kernel path and covers first launch, guidance, club selection, Today, Team, a real player profile, League, Career, and a hidden Front Office route. Those screenshots are regression evidence only; they are not art-direction approval.

## Review findings closed before checkpoint

- Hidden-truth OVR/attribute work was rejected and quarantined rather than normalized into the Package F golden. Active R1 contains no capability-derived universal OVR or Potential.
- Team exposes a compact Football Ops doorway so trades, contracts, free agency, scouting, draft/history, roster moves, staff, and organization remain reachable without a permanent Front Office tab.
- Player-facing copy has a regression scan for AI-jank phrases, raw role enums, synthetic labels, fake certainty, and zero-value staff counters.
- Source encoding has a regression gate after mojibake was found and repaired.
- Roster scrolling no longer drives React state every frame; restoration remains on controlled boundaries.
- The package manifest and lockfile were checked for the visual-QA dependencies; `npm ci --dry-run --ignore-scripts` reported `up to date`.
- Native status-bar contrast was corrected for the light Personnel Binder surfaces before the final CI.

## Native iPhone evidence and explicit deferral

The R1 project loaded successfully on the user's physical iPhone through Expo Go after the development host was corrected to the visible `RescueAdmin` Windows session and Expo account `owenrockk`. That proves the candidate can launch on the real device.

The user did **not** approve the visual direction. Direct feedback: it still looks AI-generated and still lacks models/images and the richer football-world presentation expected from a commercial franchise/rebuild game. The user explicitly chose to stop iterating on the incomplete shell and continue building the full game first, with the expectation that depth and high-end presentation are developed together going forward and that a major production-art pass remains mandatory.

The exhaustive native route-torture/accessibility checklist (all Football Ops destinations, repeated open/back/filter/compare/background-reopen, VoiceOver, maximum Dynamic Type, Reduce Motion) was not completed. It is intentionally carried forward rather than falsely marked passed.

## Deferrals after R1

R2 owns the deeper football-operations workbench and Saved/search/notes/alerts/reminders plus redesign of scouting, draft, contracts, free agency, trade, staff, organization, and grounded league pulse. The new product-direction constraint is that R2 cannot be depth-only admin software: each major workspace must also advance football identity, visual hierarchy, atmosphere, and human language using public franchise/rebuild games as a quality reference without copying their protected assets.

R3 requires approved authoritative designs for personality, conversations, promises, owner mandate/reviews, firing/unemployment/interviews/job offers, agents, and professional-network continuity. R4 owns 32-club calibration, reference provenance, generated-universe modes, long-career ecology, adaptive league meta, and legacy depth.

## Disposition

**Lock R1 as a functional recovery baseline, not as final visual acceptance.** The authoritative engine and product-shell recovery are suitable to build on; the visual/art debt is explicit and unresolved. The next architectural package must be designed before implementation rather than extending the shell ad hoc.
