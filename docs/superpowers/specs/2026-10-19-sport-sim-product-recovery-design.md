# Sport Sim Product Recovery — Design Specification

**Date:** 2026-10-19  
**Status:** written design for user review; implementation is not authorized until this spec is approved and a separate implementation plan is reviewed  
**Project:** Sport Sim — iPhone-first professional-football GM / front-office career RPG

## 1. Why this amendment exists

The first physical-iPhone Package F walkthrough exposed a product-level failure that automated tests could not catch. The app was structurally functional, but it looked and sounded like generic AI-generated admin software rather than a premium football management game. The roster also produced perceptible scroll jank on real hardware.

This is not a request to discard the simulation foundation. The deterministic core, WorldKernel, persistence, authority, knowledge boundaries, markets, development/medical primitives and play-level football remain valuable. The failure is that the player-facing product currently communicates only a thin fraction of the intended game and does so with the wrong visual language, wrong copy voice and wrong first-hour structure.

The recovery goal is therefore:

> Preserve the trustworthy football universe underneath. Rebuild the product around it so a player feels like the GM of a living football organization, not the operator of a React Native dashboard.

## 2. Source of truth and precedence

This amendment is subordinate to the constitutional architecture already accepted for the project and restores product decisions that were present in the original research/brain but weakly realized in Package F.

Precedence remains:

1. latest explicit user-approved decision;
2. frozen architecture / constitutional rules;
3. this product-recovery amendment for product UX, voice and sequencing;
4. decision-core/build spec;
5. game blueprint;
6. final pre-build research synthesis;
7. programmer preference.

No visual redesign may weaken determinism, knowledge safety, authority, historical truth, save integrity or one-engine parity.

## 3. Product north star

Sport Sim is a living football-operations career, not a roster editor and not a feature-checklist clone.

The player fantasy is:

- inherit a franchise with real problems;
- decide what kind of organization to build;
- work through imperfect information and disagreeing people;
- manage roster, cap, contracts, scouting, draft, staff, ownership and markets;
- watch those bets show up on Sundays;
- live with the people and consequences for years;
- potentially lose the job, take another one and see the old world continue without them.

The emotional test is not “can I find the Contracts screen?” It is “do I care what happens next?”

## 4. What the iPhone walkthrough proved

### 4.1 Visual-system failure

The current shell overuses giant headings, generic cards, neutral dividers, empty vertical space and undifferentiated dark surfaces. It does not establish club identity, league context, stakes or football texture. It resembles an admin/SaaS template.

### 4.2 Product-voice failure

Phrases such as “GM Snapshot,” “Roster decisions without hidden ratings,” “0 current staff views,” “No known concern,” long onboarding explanations and repeated instructional prose sound machine-authored and explain the software instead of speaking football.

### 4.3 First-hour failure

The intended first hour was a real football problem with competing views, uncertainty, opportunity cost, delegation and consequence. The current first hour is mostly onboarding copy, a sparse command page and data browsing.

### 4.4 Performance failure

The roster uses scroll position as React render state while the finger is moving. That creates unnecessary rerenders of filters, header and rows and contributes to real-device jank. A 39-player roster must not feel heavy.

### 4.5 Feature-perception failure

Many domain primitives exist, but the product does not surface them as a coherent career. Important intended experiences—ownership, career/job market, persistent agents and conversations, saved work, league pulse/news, organizational politics and long-save identity—are absent or too thin to recognize.

## 5. Recovery principles — locked

1. **Football nouns first. No software nouns in player-facing copy.**
2. **If a paragraph is required to explain a screen, redesign the screen.** Help is contextual and optional.
3. **Club identity is always present.** Team, season, phase, record, stakes and relevant resources should anchor important screens.
4. **People are the game.** Names, roles, opinions, relationships and history should replace anonymous counters wherever legitimate.
5. **Dense when useful, quiet when not.** Football operations requires information density; progressive disclosure keeps mobile usable.
6. **Uncertainty must look intentional.** “Unknown” is tied to missing evidence, disagreement or unresolved questions—not blank UI.
7. **No fake drama.** News, conflict and urgency must arise from authoritative state and real deadlines.
8. **No fake precision.** No universal OVR, true-potential number, trade-value oracle or hidden offer score.
9. **The world must visibly move.** League events, staff movement, markets and rival decisions should make time advancement feel alive.
10. **60fps-feeling common interactions are a release gate.** High-frequency lists and navigation cannot be janky.
11. **No acceptance based on “technically works.”** Player-facing acceptance includes identity, voice, pacing, performance and emotional engagement.

## 6. Visual direction

The chosen direction is a hybrid of two Figma studies in **Sport Sim Product Redesign Lab** (https://www.figma.com/design/khZWs9WKopmegkKQ0eJCE7):

- **Broadcast Front Office** for Today, Game Day, postgame and high-level league moments.
- **Personnel Binder** for roster, scouting, draft, contracts, cap and staff work.

The “Modern Franchise” direction can contribute selective polish, but it is not the foundation because it risks becoming another generic sports app.

### 6.1 Broadcast Front Office language

High-level screens should feel like a football operations desk on game week:

- club wordmark/identity;
- season phase and date;
- record / standing / playoff context when relevant;
- cap, picks or deadline only when relevant;
- one dominant active situation, not six equal cards;
- league pulse around that situation;
- restrained broadcast-style dividers, labels and score/ticker structures.

### 6.2 Personnel Binder language

Work screens should feel like a modern scouting/personnel binder:

- compact rows and comparison columns;
- position-group abbreviations (`QB`, `RB`, `WR`, `TE`, `OL`, `DL`, `LB`, `DB`, `ST`) rather than raw enum strings;
- contract/cap context inline;
- staff belief and confidence tied to named people;
- quick filter/sort/search controls;
- expandable evidence and history;
- strong selection state and fast back/compare loops.

### 6.3 Visual anti-patterns

The following are prohibited except where accessibility or platform convention genuinely requires them:

- endless same-shape cards;
- giant page titles consuming a quarter of the screen;
- raw enum names like `defensive_line` or `wide_receiver`;
- explanatory subtitles such as “Roster decisions without hidden ratings”;
- debug labels such as “synthetic” in normal play;
- generic checkmarks and “nothing here” filler as the main content;
- equal visual weight for urgent, important and optional information;
- decorative animations that compete with data or hurt scroll performance.

## 7. Product voice

The game should sound like football people, not a requirements document.

### 7.1 Voice rules

- short sentences;
- concrete nouns and verbs;
- names before abstractions;
- stakes before explanation;
- football terminology where a real front office would use it;
- plain language when jargon adds no value;
- staff opinions attributed to the staff member;
- no narrator pretending to know hidden truth;
- no congratulatory “AI coach” tone;
- no repetitive “This screen lets you…” prose.

### 7.2 Examples

Bad: `No known concern`  
Better, depending on actual state: `Full go`, `No designation`, `Limited`, `Questionable`, `Medical wants another look`.

Bad: `0 current staff views`  
Better: omit the row if nobody has an opinion; if relevant show `No fresh eval` or the unresolved scouting question.

Bad: `GM Snapshot`  
Better: the player page should simply surface `Role`, `Contract`, `Health`, `Usage`, `Reports`, `History` with football-native hierarchy.

Bad: `What changed`  
Better: show the actual event headline: `Vance’s agent pushed the deadline to Friday` or `Southport moved to No. 2`.

Bad: `Needs you`  
Better top-level label: `Decisions`, with the actual decision named beneath it.

## 8. Information architecture

The current `Command / Team / Front Office / League` structure is replaced as the long-term product model by:

**Today · Team · League · Career**

Global Search is always reachable. Saved work is reachable from Today and relevant entity screens.

### 8.1 Today

Today is not a dashboard dump. It is the GM’s desk.

It contains, in priority order:

1. **Decision** — only something that genuinely requires the user or warrants review under their delegation rules.
2. **On deck** — deadlines, meetings, rechecks, visits, market windows and game dates.
3. **Saved** — watchlist, notes, reminders and preserved reports/offers the user chose to keep handy.
4. **League pulse** — a small number of material world changes relevant to the player’s current plans.
5. **Continue** — advance to the next declared football checkpoint with the stop reason visible before advancing.

A quiet day is allowed to be quiet.

### 8.2 Team

Team owns the organization the GM currently runs:

- Roster
- Depth & Roles
- Health
- Development
- Contracts & Cap
- Staff
- Organization / Authority
- Plans
- Transactions / Roster moves

The old “Front Office” tab becomes football workflows inside Team and Today rather than a separate software category. Scouting/draft/FA/trade surfaces may open as task workspaces from Today, Team or league market context.

### 8.3 League

League answers “what world am I operating in?”

- standings;
- scores/schedule;
- teams;
- people;
- transactions;
- leaders;
- records/history;
- market movement;
- staff carousel;
- draft order / draft event;
- news/pulse grounded in simulation facts.

### 8.4 Career

Career makes the RPG explicit:

- current job and authority;
- owner mandate / review history;
- GM résumé and decision history;
- relationships and professional network;
- prior teams and preserved knowledge boundaries;
- openings/interviews/offers when unemployed or permitted;
- legacy / records / coaching-personnel tree links later in the save.

## 9. First-hour redesign

The first hour must teach through a real football problem, not screen tours.

### 9.1 Start state

Default guided start begins before a meaningful offseason decision window with:

- a flawed roster;
- an ownership expectation;
- a consequential player/position decision;
- two credible staff views that differ for understandable reasons;
- at least one unresolved evidence question;
- real alternatives across contract, draft, trade or free agency.

No scripted tutorial win, fake injury or guaranteed star.

### 9.2 First-session arc

1. Choose club situation and authority in plain language.
2. Meet the actual problem immediately.
3. Inspect relevant player, contract, report and staff evidence without leaving context.
4. Investigate one uncertainty.
5. Make, defer or delegate a real decision.
6. Advance to a named checkpoint and see routine work handled.
7. Encounter one consequence or changed condition.
8. Reach football/camp/Sunday evidence quickly enough to understand why the career matters.
9. End with a factual recap of what changed and what is next—no generic tutorial praise.

## 10. Key surface redesign

### 10.1 Roster

Roster becomes a virtualized, compact personnel table/list. Each visible row should usually show:

- name;
- football position/role;
- age/year when relevant;
- status/availability;
- contract or cap shorthand;
- one meaningful evaluation/attention marker only if it exists.

Rows do not repeat “No known concern” or “0 current views.” Absence of information is not content.

Filters use football abbreviations and grouped controls. Search stays persistent. Compare is a deliberate selection mode, not a repeated text button on every row.

### 10.2 Player profile

Top of profile establishes identity immediately:

- name / position / age;
- club and roster status;
- contract summary;
- availability;
- current role/usage;
- relevant recent football evidence.

Deeper sections:

- Reports
- Development
- Health
- Contract
- Usage / football
- History
- Relationships/commitments when legitimately modeled

Historical reports retain their as-of truth.

### 10.3 Scouting and draft

Scouting is organized around unresolved football questions and board decisions, not a generic list of prospects.

Draft workspace combines:

- organizational board tiers;
- pick clock/state;
- staff disagreement;
- roster/plan context;
- trade calls/offers;
- contingency branches;
- selected prospect evidence;
- pick history.

### 10.4 Trades / contracts / free agency

These become market workspaces rather than form screens.

Every consequential proposal shows:

- what the player/team is trying to accomplish;
- current alternatives;
- money/cap/security/role consequences;
- staff/owner constraints;
- known competition only when legitimately learned;
- next deadline / fallback.

### 10.5 Staff / organization

Staff are people, not buffs. The UI must make visible:

- role;
- responsibility;
- authority;
- area of expertise;
- current workload;
- relevant relationship/history;
- disagreements tied to evidence;
- who can propose/advise/approve/veto/execute.

### 10.6 Game Day / postgame

Game Day uses broadcast front-office language. The visual anchor is score, clock, possession, down/distance, field position and high-leverage context.

Postgame first answers:

- what happened;
- where the game swung;
- what front-office/staff assumptions received evidence;
- what changed for health, usage, roster or future plans.

Sunday Proof never invents causality.

## 11. Saved work, search and personal context

The missing “workbench” layer is required for a deep mobile management game.

A user can:

- **Save** a person/report/situation;
- **Alert me** on a specific meaningful change;
- **Remind me** at a date/event;
- **Add note** to an entity/event;
- **Preserve this** exact historical report/offer/conversation.

These are distinct semantics but should not become five separate inboxes.

Global Search understands names, teams, roles, seasons, transactions and common football concepts; exact filters remain available.

## 12. Feature-recovery matrix

### 12.1 Strong foundations — preserve

- one `FootballWorld` / one `WorldKernel`;
- deterministic save/load/replay;
- explicit authority/delegation;
- imperfect-information read models;
- scouting belief history;
- development/medical separation;
- contextual trade/contract/FA logic;
- draft primitives;
- play-level football engine;
- Package E/F GameCast result parity;
- Package G resumable-game work already committed.

### 12.2 Existing but too thin / badly surfaced — rebuild product layer

- Command Center / Today;
- roster and player profile;
- health/development;
- scouting/war room/draft history;
- trades/contracts/free agency;
- staff/organization map;
- league schedule/standings/leaders/history;
- Game Day / GameCast / postgame / Sunday Proof;
- onboarding/help;
- navigation restoration.

### 12.3 Missing or materially incomplete experiences — recover in later packages with their own design gates

- owner mandate, cash appetite, reviews and disagreement;
- GM career identity, firing, unemployment, interviews and job market;
- persistent agents with access/credibility/history;
- meaningful structured conversations/promises/commitments;
- Saved/watchlist/alerts/reminders/notes/preserved-as-of items;
- simulation-grounded news/media/league pulse;
- deeper relationship/network presentation;
- generated 32-club ecosystem and calibration at real league scale;
- staff carousel/coaching-personnel trees with long careers;
- endogenous league tactical/meta adaptation;
- long-horizon awards/Hall/legacy presentation;
- advanced 2D GameCast if later validated;
- cloud/community/challenge/monetization only after the single-player game is excellent.

## 13. Performance contract

Performance is now a product requirement, not a late optimization pass.

### 13.1 Roster/list rules

- `onScroll` may update a ref, not React state every frame.
- navigation memory commits scroll offset at controlled boundaries (`momentum end`, `drag end`, route departure/background), not continuously.
- use `FlatList`/virtualized lists for repeated entities;
- stable keys, memoized rows and stable callbacks;
- avoid recomputing full projections/filters during gestures;
- no nested vertical scroll containers for primary long lists;
- restore scroll without triggering feedback loops.

### 13.2 Acceptance targets

Common list scrolling must feel native on the user’s physical iPhone. We will instrument JS/UI frame drops during acceptance rather than relying only on stopwatch timings.

Warm navigation for common screens should remain effectively immediate. Any recurring interaction that feels sticky on the physical test device blocks friends beta.

## 14. Architecture boundaries

The redesign is presentation/orchestration unless a later feature package explicitly adds authoritative domain behavior.

- UI never owns football truth.
- Figma is a design source, not a simulation source.
- copy cannot invent facts.
- league/news prose consumes structured facts and receipts.
- visual uncertainty never reveals hidden ratings.
- navigation state is disposable product state.
- performance fixes may change rendering strategy but not authoritative outcomes.
- Package G live-game work continues to use the same game resolver; redesign cannot create a second interactive engine.

## 15. Recovery execution strategy

This recovery is too large for one implementation plan. It is decomposed deliberately.

### Recovery R1 — Product shell + first-hour identity

Implement first, before more physical acceptance:

- new design tokens / typography / spacing / hierarchy;
- `Today · Team · League · Career` shell;
- humanized copy rules and formatter/presenter cleanup;
- roster performance repair;
- redesigned Today, Roster and Player Profile;
- club identity header patterns;
- first-hour scenario structure using existing authoritative systems only; owner-specific pressure is not shown until an owner domain exists;
- remove normal-play debug/synthetic language;
- preserve diagnostics behind developer-only entry points.

R1 proves that the app can look, sound and move like the intended game. R1 does not fake later systems: Today omits Saved until R2 owns it, and Career initially shows only legitimately available current-role, authority and historical facts rather than placeholders for owner reviews or job-market features.

### Recovery R2 — Workbench + front-office workflows

- Saved/search/notes/alerts/reminders;
- scouting/draft workspace redesign;
- contracts/FA/trade market redesign;
- staff/organization redesign;
- league pulse grounded in authoritative facts.

### Recovery R3 — Career/people layer

Requires its own domain design before code:

- owner mandate/reviews;
- career/job market/firing;
- persistent agents/conversations/promises;
- richer relationships and professional networks.

### Recovery R4 — Living league / calibration / long save

Separate packages for:

- 32-club scale and calibration;
- staff carousel and personnel trees;
- league tactical adaptation;
- decades/century stress and performance;
- awards/history/legacy depth.

Package letters may continue G/H/I/J… or another ledger naming scheme; the user has explicitly prioritized completeness and quality over minimizing package count.

## 16. Relationship to Package G

Package G remains valid and valuable. Its first two tasks are committed and preserve the future live-game foundation.

However, further G implementation pauses while R1 is designed/planned/implemented enough to restore the product shell. This prevents us from adding sophisticated live-game authority to an interface we already know fails the product bar.

After R1 lands, G resumes against the new product system. G’s live decisions will use the new Today/Game Day language and design components rather than extending the old Package F shell.

## 17. Physical acceptance reset

The previous Package F device walkthrough remains useful defect evidence but is **not final product acceptance**.

F diagnostics/parity work remains valid. Visual/product acceptance restarts after R1.

Friends-beta acceptance requires:

- no generic-AI visual/copy blockers;
- smooth roster and common-list scrolling on physical iPhone;
- first session presents a real football problem quickly;
- player can identify club, phase, current stakes and next decision without tutorial prose;
- major surfaces use football-native labels and no raw enums;
- back navigation restores context;
- Reduce Motion and VoiceOver preserve all critical actions;
- GameCast/presentation still cannot change authoritative football outcomes;
- force-close/reopen and recovery remain safe;
- no debug/synthetic markers in normal play;
- no feature in the UI claims a domain capability that does not exist underneath.

## 18. Design QA questions

Every recovered screen must answer:

1. Does this look like football operations rather than software administration?
2. Is the most important football fact visible first?
3. Is the language something a football person could plausibly say?
4. Did we remove explanatory copy that should have been solved by layout?
5. Does uncertainty have a reason and provenance?
6. Is a person attached to opinions/decisions when one exists?
7. Can an expert act quickly without losing novice clarity?
8. Can the user reach evidence/history without losing current context?
9. Does this remain useful in Year 10 rather than only on first launch?
10. Is the common interaction fast on a real iPhone?

Any “no” blocks that screen from being considered recovered.

## 19. Success definition

R1 is successful when the same user who rejected the Package F shell can open the new build and immediately recognize a football game with identity, stakes and momentum—even before every future career system is complete.

The full recovery is successful when the product finally matches the original promise:

> You make consequential football decisions under imperfect information, the league keeps moving, Sundays reveal things about your bets, and years later you still remember the people and choices that got you there.
