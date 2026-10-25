# R2A Production Front-Office Bridge Design

## Intent

Make the rights-safe 32-club production universe consumable by the already-accepted Package F front-office read models and ready for mobile franchise selection, without waiting on broader career-RPG staff/personality work.

## Product rule

The player is the general-manager seat. R2A needs a legitimate authority identity for commands and knowledge-safe reads, not 32 fully authored GM NPC biographies. Deep owner/staff personalities remain later gameplay work.

## Approaches considered

1. Inject a fake viewer only in tests. Rejected because the app would still have no legitimate production GM actor and Package F would correctly fail closed.
2. Create the user GM only after onboarding with a new mutation path. Rejected for R2A because ProductSession currently creates a career from a sealed seed and first-launch setup intentionally submits no command; adding a second bootstrap mutation path would duplicate authority logic.
3. **Chosen:** seed one structural owner seat and one structural GM seat per production club, with normal role episodes and authority grants. Mobile can derive 32 playable franchise choices from the same club identities and GM-seat IDs. This reuses existing world authority/read models and keeps the production seed league-neutral until a franchise is selected.

## Seed behavior

For every production club:

- add an `Owner` person seat and `General Manager` person seat using deterministic rights-safe IDs derived only from fictional club ID;
- add open owner and general-manager role episodes beginning at the production universe start date;
- give the owner root authority across all decision categories;
- give the GM ordinary operational rights (`propose`, `advise`, `approve`, `execute`, `communicate`) for all categories except `organizational_authority`, `medical_clearance`, and `workload_usage`; owner remains the source person for those GM grants;
- do not seed ratings, private knowledge, biographies, personality truth, medical truth, or hidden evaluation data for these structural seats.

The GM intentionally has no `veto` right. Owner hierarchy therefore remains meaningful while normal roster/contracts/trades/staff/game-day front-office surfaces can expose the rights the GM actually holds.

## Mobile bridge

Expose `PRODUCTION_PLAYABLE_FRANCHISES` from the mobile career config by mapping the existing 32 rights-safe `PRODUCTION_CLUB_IDENTITIES` to the deterministic production GM-seat IDs and authored team palettes. Do **not** replace the app's current default `PACKAGE_F_CAREER_SEED` until the real 2,927-player production seed is materializable; doing so early would create 32 selectable clubs against the wrong world.

## Acceptance

Using the existing 32-club production-seed fixture:

- boot the world through `compileAndBootProductionLeague`;
- prove exactly 32 owner and 32 GM active role episodes;
- for every club, build `buildPackageFRosterView` as that club's production GM and get the expected roster row;
- build a player profile from each club's row without exposing rating/potential/XP keys;
- prove the mobile production franchise list contains exactly the same 32 club/GM pairs and authored colors.

## Non-goals

- No owner/GM personality simulation in R2A.
- No coaching/scouting staff generation in this slice.
- No automatic switch from synthetic app default to production seed before real production materialization.
- No contract blocker policy changes.
