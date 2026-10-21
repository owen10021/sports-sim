# Sport Sim R2A — Production Universe & Visual Identity Design

**Date:** 2026-10-20
**Status:** approved design direction; implementation requires the paired R2A plan
**Project:** Sport Sim — iPhone-first professional-football GM / franchise career RPG
**Depends on:** R1 functional checkpoint `b4dbff8`, product-recovery design, visual-world recovery design

## 1. Purpose

R2A establishes the first production-grade content foundation for Sport Sim. It solves two gaps that cannot be patched screen-by-screen:

1. the starting football universe must be traceable to a fresh, dated 2026 NFL reference state rather than stale or synthetic roster names; and
2. the shipped fictional universe must contain recognizable clubs and persistent people with real visual identity rather than text-only rows and monograms.

R2A is a data, identity and visual-content package. It does not replace the authoritative simulation engine and does not weaken determinism, knowledge safety, replay identity or the frozen Package A-F synthetic fixtures.

## 2. Career-start decision: begin before preseason

The default baseline career begins at the opening of the 2026 preseason, not after final 53-player cuts.

Canonical reference instant:

> **2026-08-05 23:59:59 America/New_York**

This is immediately before the August 6 Hall of Fame Game and before the first full preseason weekend on August 13-15. The August 30 reduction to 53 is therefore a playable management event rather than a decision the real NFL already made for the user.

The starting universe should include the expanded preseason/camp roster and relevant reserve/exempt statuses supported by the source material and ruleset.

### Why this is better game design

A preseason start gives the GM meaningful first-session work:

- evaluate roster-bubble players;
- set preseason roles and depth;
- decide who receives reps;
- respond to preseason injuries;
- explore trades before cutdown;
- manage waivers;
- identify practice-squad candidates;
- make the final roster reduction;
- enter Week 1 with a roster the player helped choose.

The game must not simply replay the real August 30 cuts as destiny. The 2026 reference state initializes the problem; the user's decisions create the fictional result.

## 3. Snapshot identity and staleness

Every reference release stores:

- `snapshotId`;
- `effectiveAt` with timezone;
- source manifest entries with retrieved/effective dates;
- normalized-data schema version;
- importer/compiler version;
- normalized content checksum;
- validation report checksum;
- contract representability report checksum.

The August 5 snapshot is immutable. A later transaction or current roster page cannot silently mutate it. Future roster updates are separate versioned releases.

## 4. Source and provenance policy

R2A is built from public factual information with provenance, not remembered rosters or an undated current-page scrape.

Source priority:

1. official NFL league calendar, transactions and official team roster/transaction material for dated membership/status;
2. official club announcements when league-level material is incomplete;
3. established cap/contract references such as Over The Cap for public contract/cap accounting;
4. established statistical/transaction references such as Pro Football Reference for cross-checking.

When sources disagree, the importer records the disagreement and requires an explicit resolution. It must never silently choose whichever value is easiest to parse.

A page viewed later in the season is not proof of the August 5 roster. Historical membership is reconstructed from cutoff-era roster material and dated transactions.

The mobile app never scrapes the web at runtime.

## 5. Reference snapshot contents

The normalized reference dataset targets all 32 clubs and records, where publicly supportable at the cutoff:

- expanded preseason/camp roster membership;
- active, reserve, PUP/NFI, exempt/suspended and other relevant status;
- position;
- age/date-of-birth or age-equivalent source fact;
- NFL experience/career stage;
- height/weight or build-class inputs;
- current contract term;
- base salary, signing bonus, guarantees and cap-relevant components represented by source data;
- public club cap commitments and cap context;
- owned/traded draft capital where the current domain can represent it correctly;
- staff/role structure needed by the current organization model;
- public depth/role context only when explicitly sourceable.

The snapshot does **not** create a universal real-player OVR or fixed potential number.

## 6. Preseason roster mechanics requirement

R2A cannot import an expanded roster into a simulation that only understands a final regular-season roster.

Before production seeding, the domain must be audited for:

- preseason roster limit representation;
- active/reserve/exempt counting rules needed at the cutoff;
- final cutdown to 53;
- waiver eligibility/process interactions;
- practice-squad formation after cutdown;
- IR/PUP/NFI transitions relevant to the start window;
- preseason game participation and usage authority;
- CPU roster-reduction behavior under the same information/legality rules as the user.

A missing rule becomes an explicit sim-core design task. It must not be faked in the UI or pre-resolved by the content importer.

### 6.1 Preseason salary-cap fidelity is a production gate

The August 5 start occurs inside the NFL offseason accounting window. Production cap space therefore cannot be computed by summing every camp contract against one league-wide cap number.

Before the 2026 production seed may claim accurate club cap room, the authoritative domain must represent and prove:

- the 2026 league base cap of **$301,200,000**;
- club-specific adjusted-cap changes, including sourced carryover from 2025 and any other imported adjustment the production snapshot relies on;
- the offseason **Top-51** accounting window through the first day of the regular season;
- correct treatment of signing-bonus proration outside the Top 51;
- separate public `creditedSeasons` and `accruedSeasons` facts rather than one generic experience field;
- entry/acquisition facts needed to distinguish drafted players from undrafted free agents when the CBA treatment differs;
- the 2026 credited-season minimum-salary schedule;
- veteran salary-benefit treatment for any imported contract that uses it, or an explicit representability blocker for that contract;
- experience-sensitive waiver eligibility before production waivers claim NFL fidelity.

The production-facing cap API must be date-aware. The existing legacy `capPosition` behavior remains valid only for frozen synthetic rules that omit the production policy. A production path may not silently call that legacy function and label the result NFL-accurate.

If any required public service/acquisition/carryover fact is unavailable for a player or club, exact preseason cap space fails closed for that entity rather than inferring from age, roster status or remembered football knowledge.

## 7. Contract representability audit

Reference fidelity must not be faked by flattening contract details that the current simulation cannot express.

Each imported contract is classified as:

- **exactly representable**;
- **representable with an explicit documented transform** that preserves management consequences;
- **not representable** because the current model lacks a material concept.

`not representable` is a design finding. Material gaps trigger a separate sim-core task before production import relies on them.

No importer may silently collapse a complex contract into an apparently exact simple contract.

Future guaranteed salary is specifically fail-closed until the domain can preserve the CBA's release consequence at **present value**, including the applicable league-year Discount Rate and sufficient payment-timing detail. Moving the nominal guaranteed amount into the release year is not considered exact representation. The `nfl_2026_signing_bonus_v1` signing-bonus acceleration work does not by itself unlock this contract class.

Likewise, veteran salary-benefit contracts, option/void structures, LTBE/NLTBE incentives, workout/per-game bonuses and other unsupported cap mechanisms remain blocked unless a separately reviewed rule package proves their management consequences.

## 8. Reference, football and presentation identity stay separate

R2A preserves three layers.

### Reference identity

Development-side mapping to the real source entity and source facts for calibration, freshness checks and provenance.

### Football identity

Stable internal club/person IDs, roster relationships, contracts, public stats/history and authoritative simulation state. The engine operates on this layer.

### Presentation identity

The shipped fictional display name, club brand, number treatment, portrait identity, uniform treatment, stadium/city art and other visual assets.

The engine must not depend on an official NFL logo, real-player face, trademark or reference display name.

The rights-safe commercial build must not require real-reference mappings at runtime.

## 9. Fictionalization goal

The fictional league should feel familiar without reading like a parody or a bargain-bin roster mod.

A knowledgeable fan should often infer the real-world archetype that informed a starting player from the combination of role, build, career stage, contract context and restrained identity echoes. Once the career begins, the fictional player owns his own history.

## 10. Name-authenticity system

Names should be closer than generic random names but more credible than one-letter knockoffs.

### Cornerstones / highly recognizable players

A fictional name may preserve one strong phonetic or cadence anchor from the reference identity while changing the rest enough to form a believable independent identity.

Allowed techniques include:

- similar first-name cadence plus a distinct surname;
- surname in the same phonetic family plus a distinct first name;
- preserved initials with changed phonetics;
- recognizable nickname-style rhythm without copying the full real name.

Outputs may be in the spirit of `Dane Mayes`, `Rhamel Stevens` or similar recognizable-but-fictional names. These examples establish desired distance, not mandatory final content.

### Established starters / rotation players

Use a moderate echo: shared cadence, initials, syllable pattern or one phonetic family, with more distance than the cornerstone tier.

### Depth players and future generated players

Use believable football-player name generation with little or no reference echo. Future rookies do not need to resemble 2026 real players.

### Name quality gates

Reject:

- exact real-player full names in the rights-safe pack;
- both real first and last names with only punctuation/suffix changes;
- obvious joke names;
- implausible misspellings created only to dodge exact matching;
- excessive duplicate fictional names;
- a league where every player uses the same obvious substitution trick.

Close echoes receive human review.

## 11. Football-archetype resemblance

Reference-informed fictional players may preserve broad recognition cues such as:

- position and role;
- age/career stage;
- height/weight/build class;
- handedness where material;
- broad movement/play-style archetype;
- roster/depth context;
- contract/cap problem shape;
- broad gear tendencies;
- broad hair/facial-hair category;
- broad visual age/presence.

These cues do not authorize copying an identifiable face, tattoo, scar, exact biography or other distinctive likeness marker.

## 12. Persistent visual DNA

Every portrait-capable fictional person receives stable `VisualIdentityProfile` data derived from a deterministic identity seed.

It may include:

- skin-tone palette index;
- face/head-shape family;
- eye/brow family;
- nose/mouth/chin family;
- hair style/color;
- facial-hair style/color;
- age-treatment band;
- body/build class;
- pose family;
- equipment/apparel tendencies;
- accessory eligibility;
- portrait background/lighting family;
- identity seed/version.

The same person remains recognizable for his entire career. Team apparel/background and age treatment may change; core facial identity cannot randomly regenerate after a trade, save/reload or app update.

## 13. Portrait production architecture

R2A uses high-quality stylized 2D/2.5D people, not runtime 3D characters.

The portrait system is a deterministic layered renderer built from curated original art parts. `VisualIdentityProfile` selects layers and parameters. The UI consumes a stable abstraction such as `PersonPortrait`; the rendering backend stays swappable so a later SVG/Skia/raster-cache decision does not rewrite screens.

Portraits must:

- look intentionally illustrated rather than malformed/generated;
- read at roster and profile sizes;
- preserve one identity across contexts;
- support team changes without changing the face;
- avoid repeated-face syndrome;
- remain smooth during aggressive roster scrolling;
- provide a graceful fallback when an asset is unavailable.

Development tooling may use public factual appearance descriptors and manual broad-trait observation. Production assets must not trace, face-swap or directly transform a real player's photograph into the fictional portrait.

## 14. Club identity system

The 32-club production universe must not arrive as 32 anonymous abbreviations.

Each fictional club receives:

- primary mark;
- compact mark;
- wordmark;
- primary/secondary/neutral palette;
- accessibility-safe variants;
- helmet/uniform concept metadata;
- repeating texture/pattern;
- stadium identity art hook;
- city/region establishing-art hook;
- matchup lockup rules.

The assets are original fictional professional-football identities. Official marks and uniform artwork are not required by the engine.

## 15. Reference-to-fictional club mapping

For baseline production content, each fictional club may inherit the **football problem shape** of one August 2026 reference club:

- roster age distribution;
- position-group strengths/weaknesses as later calibration supports;
- contract/cap pressure;
- draft-capital shape;
- competitive window;
- roster construction style;
- preseason roster-bubble shape.

The fictional city/name/brand is independent. Mapping is development provenance, not player-facing canon.

## 16. Package boundaries

Recommended decomposition:

- `packages/reference-data` — development-only normalized reference schemas, provenance manifest and frozen source-derived snapshot;
- `tools/reference-import` — acquisition, normalization, reconciliation and report generation;
- `packages/league-content` — rights-safe fictional 32-club content consumed by the production seeder;
- existing `packages/sim-core` — authoritative rules/state/commands only, modified only when a representability/rules audit proves a real capability is missing.

Dependency direction is fixed:

`reference sources -> normalized snapshot -> audits -> fictionalizer/content compiler -> rights-safe league content -> production world seed -> ProductSession`

`sim-core` never imports reference sources.

## 17. Deterministic content compilation

Given identical normalized reference data, content schema version, fictionalization seed/version, approved club identities and portrait-part version, compilation must produce byte-identical rights-safe league content and identity hashes.

A content change must be attributable to a changed snapshot, source resolution, compiler version, seed/version or authored asset version.

## 18. Frozen synthetic fixtures remain frozen

Package A-F synthetic scenarios/goldens remain regression fixtures. R2A must not overwrite them with the 32-club production content pack.

Production content gains its own seed/import tests and content identity. Existing fixtures continue proving determinism, replay and knowledge boundaries independently.

## 19. Hidden-truth boundary

R2A must not recreate the rejected capability-to-OVR shortcut.

The reference snapshot contains public facts and content/calibration inputs, not omniscient player ratings. Any later latent-capability calibration requires its own approved empirical design and must preserve the observation/belief boundary.

The product UI shows what the organization legitimately knows, not development-side reference truth.

## 20. Production-world readiness gates

R2A is not complete because one JSON file contains 32 rosters.

The build must prove:

- exactly 32 reference clubs and 32 fictional clubs;
- every cutoff player belongs to a legal normalized preseason/status bucket;
- no duplicate active membership across clubs;
- roster counts obey the modeled preseason rules;
- transaction reconstruction agrees with the August 5 cutoff;
- contract audit has no silently lossy imports;
- each fictional player has stable internal and display identity;
- each portrait-capable person has deterministic visual DNA or an explicit fallback;
- no required commercial runtime path depends on real-reference IDs/assets;
- repeated compilation yields the same checksum;
- Package A-F goldens remain unchanged.

## 21. Visual integration proof

R2A must prove identity in real product contexts before later R2 work expands every Football Operations screen.

Minimum proof:

- Team/Roster with compact portraits and stronger club identity;
- Player Profile with the same person's larger portrait;
- Today with club branding and person/event visual context;
- one League/team surface showing two clearly distinct club identities;
- one transaction/news card reusing the same person/team identity.

An isolated component gallery is insufficient.

## 22. Performance and accessibility gates

The identity system cannot undo R1's scroll recovery.

Required acceptance includes:

- aggressive roster scrolling with portraits enabled;
- bounded memory across repeated navigation;
- no horizontal overflow on supported iPhone widths;
- useful accessibility labels where imagery conveys identity;
- no critical state communicated by color/portrait alone;
- Dynamic Type cannot push art over primary actions;
- Reduce Motion retains a complete usable path;
- missing/corrupt assets fall back without blocking football work.

## 23. Anti-AI / anti-template gates

R2A fails review if:

- the roster is still repeated text boxes with decorative faces bolted on;
- the same screen can be recolored and passed off as every club;
- portraits visibly reuse the same face with trivial hair swaps;
- names read like jokes, typos or universal one-letter substitutions;
- explanatory copy is doing work the layout should do;
- imagery has no person/club/event identity;
- screenshots still resemble generic SaaS software more than a football product.

## 24. What R2A deliberately does not own

R2A does not implement:

- the complete R2 Football Operations workbench redesign;
- Saved/search/notes/reminders/alerts;
- owner mandates/personality;
- agents/conversation simulation;
- firing/interviews/job market;
- Generated Universe career ecology;
- final empirical latent-capability calibration;
- runtime 3D character/stadium rendering;
- live network roster updates inside an existing career.

Those remain later R2/R3/R4 or calibration packages.

## 25. Implementation decomposition

After this spec, implementation should proceed as independently reviewable slices:

1. reference/provenance schema and frozen snapshot format;
2. August 2026 acquisition/reconstruction tooling;
3. preseason-roster/rules representability audit;
4. contract representability audit;
5. deterministic fictional identity compiler and name-quality gates;
6. visual-DNA model and renderer proof;
7. original 32-club identity/content schema;
8. rights-safe production seed adapter;
9. real-screen identity integration proof;
10. 32-club completeness, stale-data, performance and no-leak acceptance.

Each slice uses TDD where code-testable, preserves failures and receives a fresh review gate before the next slice depends on it.

## 26. Success definition

R2A succeeds when:

- the project can prove exactly what the August 5, 2026 preseason starting state was and where each material fact came from;
- no stale 2025 or post-cutoff 2026 roster state can silently enter the baseline;
- the user begins before final cuts and personally shapes the Week 1 roster;
- the shipping universe is rights-safe and fictional while preserving recognizable current football problem shapes;
- cornerstone fictional players feel familiar through restrained names, football archetypes and visual presence without being literal copies;
- players and clubs are visually recognizable across product contexts;
- content compilation is deterministic and does not leak reference/hidden truth into runtime presentation;
- the app looks materially more like a living professional-football world and materially less like generic software;
- existing simulation determinism, authority, knowledge safety and frozen regression identities remain intact.

> A knowledgeable football fan should open preseason camp and immediately feel that this universe was built from the 2026 league they recognize — then make enough decisions that Week 1 belongs to their career, not ours.
