# Sport Sim Visual World Recovery — Design Specification

**Date:** 2026-10-19  
**Status:** written design for user review; implementation is not authorized until this spec is approved and a separate implementation plan is reviewed  
**Project:** Sport Sim — iPhone-first professional-football GM / franchise career RPG
**Parent spec:** `2026-10-19-sport-sim-product-recovery-design.md`

## 1. Why this amendment exists

Physical-device review proved that the product-recovery work fixed some hierarchy, copy and navigation problems but still left the game visually lifeless. The product remains dominated by dark neutral surfaces, typography, dividers and repeated management tables. It communicates information, but it does not convincingly communicate a football world.

That failure is larger than color choice. Sport Sim currently lacks enough visible identity at the levels that make sports emotionally memorable:

- clubs do not have strong visual brands;
- players and staff do not have recognizable faces;
- stadiums/cities do not establish place;
- matchup, draft, signing and game-week moments do not feel like events;
- the same structural dark treatment dominates every organization;
- important screens often look like software with football nouns rather than a football game.

The correction is therefore:

> Build a stylized fictional football universe with recognizable clubs, people, places and event presentation, then let the management UI sit inside that world rather than asking the UI itself to carry all personality.

## 2. Product north star

The primary emotional target is **fun football universe first, professional football operations second**.

The game remains deep, deterministic, knowledge-safe and management-heavy. It does not become arcade football, a cartoon management toy or a direct-control sports game. But depth is no longer expressed through austerity.

The player should feel:

- proud or embarrassed by a club identity;
- attached to players, scouts, coaches, owners and rivals as recognizable people;
- aware of where games are happening and what kind of place each franchise represents;
- anticipation when opening a draft, matchup, signing or playoff screen;
- visual contrast between ordinary desk work and major football moments;
- that changing teams changes the atmosphere of the career without changing navigation logic.

A good test is: if all text were temporarily removed, a screenshot should still look like it belongs to a specific football universe and usually to a specific club or event.

## 3. Chosen art direction

The locked direction is **Stylized Franchise World**.

It combines:

- believable but illustrated player/staff portraiture;
- bold fictional club branding;
- modern sports-broadcast framing for games, matchups, draft and major league moments;
- cleaner personnel/workbench layouts for dense management tasks;
- controlled use of photography-like/stadium/city illustration for place and atmosphere;
- team-derived color and texture rather than one universal black/gray shell.

It explicitly rejects both extremes:

### 3.1 Not broadcast-photorealism

Pure broadcast realism would push the product toward licensed-sports imitation and subdued real-world television graphics. It also makes fictional faces, clubs and venues harder to keep visually coherent.

### 3.2 Not exaggerated arcade/cartoon

Full cartoon proportions, mascot-heavy UI and neon game-show presentation would undermine the serious long-save GM simulation and make contracts/scouting/history harder to read.

### 3.3 Desired tone

Think premium fictional sports universe: grounded proportions, strong shapes, expressive team identity, editorial illustration, believable uniforms and facilities, and enough stylization that generated/commissioned assets can remain consistent across decades.

## 4. Visual-system reset

The current "dark structural palette + one accent color" rule is no longer sufficient as the default product identity.

### 4.1 Structural surfaces

The app supports multiple structural surface families:

- **light paper/cream** for personnel, contracts, scouting and daytime organization work when the club palette supports it;
- **mid-tone/team-tinted** work surfaces for team hubs and club identity moments;
- **dark broadcast** surfaces for Game Day, night games, draft stage, playoffs and high-drama event presentation;
- **neutral data surfaces** only where dense comparison requires maximum legibility.

Dark mode remains available as a presentation mode and may be dominant for certain club/event themes, but it is no longer the universal visual metaphor for professionalism.

### 4.2 Team theming rule

The earlier law "theme the room; do not rearrange the furniture" remains locked.

Each franchise may change:

- primary/secondary/accent colors;
- background tone family;
- subtle texture/pattern;
- masthead/hero art;
- logo/wordmark treatment;
- stadium/city imagery;
- uniform/helmet accents;
- selected states and event graphics.

It may not change:

- navigation placement;
- core information hierarchy;
- accessibility semantics;
- where common actions live;
- what data is authoritative.

The player can learn one interface while still feeling a meaningful change of environment after taking another job.

## 5. Club identity system

Every playable organization eventually requires a complete identity kit rather than a three-letter abbreviation.

Minimum identity assets per club:

1. primary logo;
2. simplified small-size mark;
3. wordmark;
4. primary, secondary and neutral colors;
5. accessibility-safe UI variants of those colors;
6. helmet shell/facemask/stripe concept;
7. home and away uniform concepts;
8. one repeating texture/pattern derived from the identity;
9. stadium identity art;
10. city/region establishing art;
11. rivalry/matchup-compatible lockup rules.

The initial recovery may prove the system with a smaller club set before R4 generates/calibrates the full 32-club ecosystem, but the asset schema must already support all 32 without redesign.

### 5.1 Logo rules

Logos must:

- read at 24–32px list size;
- read at hero size;
- avoid tiny internal detail that collapses on iPhone;
- remain distinguishable in grayscale/high-contrast contexts;
- work on both light and dark backgrounds;
- feel like fictional professional football marks, not generic esports logos or clip-art mascots.

### 5.2 Brand consistency

Team color is not permission to flood every screen. Dense football information remains readable first. Brand appears most strongly in headers, identity blocks, selection, matchup/event framing and meaningful accents.

## 6. People system

People are a core visual asset class, not decoration.

### 6.1 Portrait direction

The first production portrait system uses **high-quality stylized 2D/2.5D portraits**, not full 3D characters.

Reasons:

- materially higher personality-per-engineering-hour;
- practical consistency across thousands of generated careers;
- easier age/team/wardrobe variation;
- fast loading and mobile-friendly memory footprint;
- usable in roster rows, player profiles, reports, news, draft boards, Game Day and career history;
- does not commit the project to a 3D renderer before the management game is excellent.

### 6.2 Portrait coverage

Portrait-capable person types include:

- players;
- prospects;
- GMs;
- owners;
- coaches;
- scouts;
- medical/performance staff when surfaced;
- agents when R3 adds them.

### 6.3 Portrait states

A person identity should support presentation metadata such as:

- age band;
- role/person type;
- current club affiliation;
- current uniform/team apparel where relevant;
- free-agent/unaffiliated treatment;
- historical-team context without rewriting the underlying portrait identity.

The same person must remain recognizable after changing clubs. Team apparel/background may change; facial identity must not randomly regenerate.

### 6.4 Avoid uncanny content

No normal-play screen should show malformed or inconsistent generated faces. Asset generation requires a review/rejection pipeline and deterministic identity linkage. Missing portrait is better than a visibly broken portrait.

## 7. Place system

Football careers need physical place.

### 7.1 Stadium identity

Each club should eventually expose:

- exterior/establishing stadium art;
- field/end-zone/scoreboard identity treatment;
- day/night/weather-compatible variants where useful;
- capacity/venue facts only when the domain actually owns them.

### 7.2 City/region identity

A small amount of city/region art can establish personality on:

- career/job transitions;
- team selection;
- major matchup screens;
- schedule/travel context;
- championship/legacy moments.

This is atmosphere, not a city-building subsystem.

## 8. Event presentation system

Ordinary work should be efficient. Major football moments should feel different.

Reusable event presentation families:

- matchup/game week;
- Game Day / GameCast;
- postgame;
- draft announcement / on-the-clock;
- major signing;
- trade completed;
- staff hire/fire;
- season opener;
- rivalry game;
- playoff clinch/elimination;
- championship;
- major award/record;
- job offer / career move when R3 owns that domain.

Each event family may combine team marks, portraits, venue art, typography and motion, but must consume authoritative facts only.

## 9. Screen-level application

### 9.1 Today

Today becomes the most visually alive everyday surface.

It should use:

- club identity in the masthead;
- matchup/stadium art when a game is the next major event;
- a portrait when the dominant situation is meaningfully about a person;
- team/league marks in league pulse;
- restrained workbench rows beneath the hero context.

A quiet day remains quiet, but not anonymous.

### 9.2 Team

Team screens retain a stable functional shell but gain club identity and people.

Roster rows can use compact portrait/number/logo cues where performance permits. Player profiles should treat the portrait, number, position, team mark and status as the identity anchor rather than opening with a spreadsheet-like title block.

Depth, health and development should visually connect information to recognizable players instead of producing anonymous repeated rows.

### 9.3 League

Standings, schedules, scores and team lists should use club marks by default.

League overview can use event/matchup graphics selectively. It should never become a wallpaper-heavy feed that obscures sports information.

### 9.4 Career

Career should feel like a GM RPG rather than a permissions report.

The current job identity uses:

- GM portrait/avatar;
- club logo/wordmark;
- location/stadium identity selectively;
- tenure and role;
- meaningful authority summary;
- later owner/network/job-market relationships when those domains exist.

Career history is visually distinct from league history, team history and player history.

### 9.5 Scouting / Draft

Prospect portraits, school/source identity if legitimately modeled, board tiers and team logos should make the draft feel like an event.

The War Room receives a stronger dedicated visual language than routine roster browsing: on-clock team, next pick, club branding, prospect identity, trade calls and draft-stage context.

### 9.6 Contracts / Free Agency / Trades

People and teams carry the visual hierarchy:

- player portrait;
- team marks;
- money/cap/term;
- role/fit/staff context;
- market competition only when known.

These remain workspaces, not collectible-card shops.

### 9.7 Game Day

Game Day is the strongest dark/broadcast environment in the product.

Score, clock, possession, field position and team identity dominate. Venue/matchup art establishes the event before the user moves into dense GameCast information.

## 10. History taxonomy

The current product mistake of routing semantically different histories into one archive must never recur.

These are distinct products with distinct visual anchors:

- **Player History** — one person’s teams, contracts, injuries, roles, stats and milestones;
- **Staff/Person Career History** — employment, responsibilities, teams and significant organizational episodes;
- **Team History** — seasons, leaders, playoff runs, major eras, transactions and staff/player lineage;
- **Season History** — one league year as a historical snapshot;
- **League History** — cross-season champions, records, leaders, franchise movement and league evolution;
- **GM Career History** — the user’s jobs, decisions, results, relationships, achievements and exits.

They may share low-level timeline components, but not route identity, page title, primary model or navigation semantics.

## 11. Asset production architecture

Visual assets must be treated as versioned product data.

### 11.1 Asset manifest

Introduce presentation-only manifests keyed by stable IDs, for example:

- `clubId -> ClubVisualIdentity`;
- `personId -> PersonPortraitIdentity`;
- `venueId -> VenueVisualIdentity` when venue domain exists;
- event type -> reusable presentation frame.

No asset lookup may become authoritative football truth.

### 11.2 Deterministic linkage

A saved career must not produce a different face/logo merely because the app restarted or an image-generation model changed. Once an identity is accepted into a save/product data set, its stable asset reference is preserved.

### 11.3 Generated asset workflow

AI-assisted generation may be used as an art-production tool, but not as an uncontrolled runtime generator.

Workflow:

1. define art brief and identity constraints;
2. generate candidates;
3. human/product review rejects malformed/generic/inconsistent results;
4. approved asset is normalized/cropped/optimized;
5. metadata and accessibility fallbacks are added;
6. asset is versioned and linked to a stable identity;
7. runtime loads the approved asset only.

No live game screen should wait on image generation.

### 11.4 Fallbacks

Every visual identity has graceful non-image fallbacks:

- monogram/wordmark for missing club image;
- silhouette/initial treatment for missing portrait;
- neutral venue treatment when no venue art exists.

Fallbacks must look intentional, not broken.

## 12. Performance budget

Visual life cannot reintroduce jank.

Requirements:

- optimized local assets for high-frequency surfaces;
- image sizing appropriate to actual display dimensions;
- cached portrait/logo assets;
- no giant hero image decoded for a 32px row icon;
- virtualized lists remain virtualized;
- avoid animated image backgrounds on scrolling workspaces;
- prefetch only near-term high-value assets;
- fallbacks render immediately while optional imagery loads;
- common navigation and roster scrolling remain release-gated on physical iPhone.

## 13. Accessibility

Visual richness may never become the sole carrier of information.

- logos include spoken club identity where needed;
- portraits are decorative when the adjacent name already identifies the person, otherwise meaningful labels are supplied;
- team color is never the only indicator of selection/state;
- light and dark variants meet contrast requirements;
- Reduce Motion removes nonessential broadcast movement without removing event meaning;
- text remains usable with Dynamic Type over imagery;
- background imagery must never compete with dense decision text.

## 14. Motion and delight

The game should feel alive, but repeat actions must remain fast.

Good motion targets:

- quick matchup reveal;
- team mark transitions;
- draft pick/on-clock change;
- score change;
- trade/signing confirmation;
- playoff advancement;
- career/job transition.

Bad motion targets:

- every tab switch;
- every roster row;
- repeated card entrance animations;
- slow cinematic transitions before ordinary management work.

Haptics/sound may later reinforce major moments, but require their own product/audio design rather than ad-hoc effects.

## 15. Relationship to recovery packages

### R1 amendment — identity proof

R1 must no longer be accepted solely on improved typography/navigation.

Before R1 is considered visually recovered, it must prove the visual-world system on a constrained set of surfaces:

- Today;
- Team/Roster;
- Player Profile;
- League overview/standings/schedule;
- initial Career home.

This proof may use the currently available test clubs, but the architecture must be 32-club-ready.

### R2 — Football Operations + workbench

R2 owns full application of the visual-world system to:

- scouting;
- draft;
- contracts;
- free agency;
- trade center;
- staff;
- organization/authority;
- Saved/search/notes/alerts;
- league pulse.

R2 should be designed as a coherent suite before implementation. No screenshot-by-screenshot patching of legacy Package F routes.

### R3 — Career/people world

R3 extends portraits and identity into:

- owners;
- agents;
- relationships;
- job market;
- interviews/offers;
- firing/exits;
- professional network;
- GM career history.

### R4 — Living league scale

R4 completes the large content system:

- full 32-club identity set;
- long-save staff/person visual continuity;
- awards/legacy/event imagery;
- deeper stadium/city variety;
- historical visual continuity where practical.

## 16. No-runtime-3D decision

Full 3D people/stadium scenes are explicitly deferred.

The management game does not need 3D to feel alive, and adding it now would create a large rendering, animation, content and performance subsystem before the core product is stable.

2D/2.5D portraits, logos, uniforms, stadium illustration and event composition are the chosen first system. 3D may be reconsidered only after the core management loop, R2 workflows and career depth are excellent.

## 17. Anti-AI / anti-template visual test

A recovered screen fails review if:

- removing the text leaves no clue which club/world/event it belongs to;
- the same screenshot could be recolored and passed off as every team;
- a generic rounded rectangle is used because no domain-specific component was designed;
- dark gray is used by habit rather than because the moment calls for it;
- generated art is inconsistent, malformed or obviously unrelated to the established identity;
- every person is represented only by text initials despite a portrait system existing;
- major football events look visually identical to ordinary settings/account screens;
- imagery is decorative noise that reduces information clarity;
- visual polish claims a domain fact that the simulation does not own.

## 18. Acceptance scenarios

### 18.1 Club-change test

Switch the same save/workflow between two test clubs. Navigation and action placement remain familiar, but screenshots should clearly feel like different organizations through brand, art and atmosphere.

### 18.2 Person-recognition test

Open a player/person from multiple contexts. The same individual remains recognizably the same person while affiliation presentation changes legitimately over time.

### 18.3 Event contrast test

Ordinary roster browsing, draft night and Game Day must look related but emotionally distinct. Draft/Game Day should feel like events without making routine work cumbersome.

### 18.4 Light/dark test

At least one club/workspace proves a lighter personnel surface and one event proves a dark broadcast surface. Both remain legible and clearly part of the same product.

### 18.5 Small-device test

Portraits, logos and themed headers cannot cause clipping, horizontal overflow or loss of primary actions on supported iPhone sizes.

### 18.6 Performance test

Aggressive roster scrolling and repeated Team/League navigation remain smooth with logos/portraits enabled. Asset loading cannot regress the previously recovered scroll architecture.

## 19. Implementation planning boundaries

The later implementation plan must separate:

1. visual identity/data architecture;
2. initial art-direction proof and asset pipeline;
3. theme/surface primitives;
4. R1 surface integration;
5. route/history semantic correction where the visual audit exposed structural bugs;
6. R2 workspace design and implementation as a separate package;
7. later R3/R4 content expansion.

The plan must not attempt to generate all 32 final clubs, thousands of portraits and every future event asset in one task.

## 20. Success definition

The visual-world recovery succeeds when Sport Sim no longer feels like a dark professional dashboard that happens to contain football data.

It should feel like a fictional football universe the player wants to inhabit:

- recognizable teams;
- recognizable people;
- recognizable places;
- meaningful visual differences between everyday work and major events;
- enough color and atmosphere to be fun;
- enough restraint and hierarchy to remain a deep management game;
- no loss of performance, accessibility, determinism, authority or knowledge safety.

The final emotional bar is simple:

> Opening the app should make the player want to see what is happening in their football world, not remind them that they are operating software.
