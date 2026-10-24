# 2026 Preseason Roster Designations Design

## Intent

Make the August 5, 2026 production universe represent the roster states that actually exist at the frozen cutoff without flattening them into synthetic regular-season buckets. This slice owns only the statuses present in the reconstructed cutoff: active, reserve, Active/PUP, Active/NFI, and nflverse E14 international-player exemptions.

## Evidence at the frozen cutoff

The deterministic cutoff reconstruction contains 2,927 memberships: 2,841 active, 49 reserve, 5 PUP, 4 NFI, and 28 exempt. Every one of the 28 exempt rows originates from nflverse status `E14`, whose published roster-status dictionary defines it as an exempt international player. There are no suspended, practice-squad, or practice-squad-reserve memberships at the August 5 start.

NFL's 2026 calendar states that Active/PUP and Active/NFI players are still active-list players before final reduction; at final reduction they may move to Reserve/PUP or Reserve/NFI, be terminated/waived/traded, or continue to count on the Active List. NFL Football Operations states the offseason international exemption expires at final roster reductions. The 2026 calendar separately says Reserve/Exempt players who were not counting against the 90-player limit begin counting at final reduction.

## Approaches considered

### A. Expand `RosterStatus` into every list name

Rejected. `RosterStatus` is also used as a transaction destination and capacity bucket. Adding PUP/NFI/exempt directly would make existing fall-through logic count them as practice squad or allow nonsensical free-agent/waiver destinations.

### B. Flatten PUP/NFI to active and E14 to reserve

Rejected. It loses football availability and roster-counting consequences and violates the approved R2A requirement not to pre-resolve unsupported domain facts in the importer.

### C. Keep bucket status and add an orthogonal designation (selected)

`RosterMembership.status` remains `active | reserve | practice_squad`. Add an optional designation for list/legal state. This preserves existing transaction contracts while making availability and capacity rules explicit.

## Selected model

Add `RosterDesignation = 'pup' | 'nfi' | 'international_exempt'` and optional `designation` on seed/runtime membership records.

At August 5:

- reference `active` -> bucket `active`, no designation;
- reference `reserve` -> bucket `reserve`, no designation;
- reference `pup` -> bucket `active`, designation `pup`;
- reference `nfi` -> bucket `active`, designation `nfi`;
- reference `exempt` -> bucket `active`, designation `international_exempt`, but only while the frozen cutoff proof continues to show nflverse `E14` for every such row.

Generic `other`, suspended, generic Commissioner Exempt, practice-squad-reserve, or any future source status not covered above remains fail-closed.

## Counting

Roster-limit windows gain an optional `internationalExemptCountsAgainstActive` boolean. Legacy/synthetic manifests omit it and retain exact current behavior.

For active-bucket membership:

- no designation: counts against active limit;
- PUP/NFI: counts against active limit;
- international exemption: counts according to the effective roster-limit window.

The production 2026 policy is `false` through August 29 and `true` from the August 30 final-reduction window onward. A still-exempt player on August 30 therefore contributes to active compliance and forces a real roster decision instead of vanishing from the cutdown problem.

Reserve and practice-squad counting remain unchanged.

## Football availability

PUP and NFI are not eligible for game-day activation while the designation is present. International-exempt players remain eligible for preseason football if otherwise active/medically eligible; the exemption is a roster-counting status, not an injury designation.

This slice does not invent PUP/NFI medical clearance. Existing medical state remains authoritative and independent.

## Mutation boundary

Existing generic `roster_status_v1` actions do not manipulate designated memberships. A designated membership must use a later dedicated list-transition command so activation windows, designation preservation/clearing, and cutdown legality can be modeled explicitly. The generic command therefore fails closed if `designation` is present.

This slice is representation + counting + availability + production seeding. Dedicated Active/PUP/NFI -> Reserve/PUP/NFI and exemption-expiration transitions are a follow-up sim-core task before production acceptance.

## Seed and rights-safe boundary

Package-C seed parsing accepts optional `designation`; old seeds omit it and remain structurally/hash compatible. The production seed adapter maps only the proven August 5 statuses above. No reference IDs or raw status codes enter the commercial seed.

## Non-goals

- Commissioner Exempt / disciplinary suspension semantics;
- practice-squad injured/reserve semantics;
- full regular-season PUP/NFI return-window automation;
- medical diagnosis or hidden capability inference;
- changing legacy synthetic fixtures or Package A-F goldens.

## Acceptance

The slice is accepted when:

1. seed parser/runtime membership preserve the optional designation;
2. PUP/NFI count toward August 5 active capacity but cannot be active on game day;
3. E14 international exemptions do not count against the 90-player limit before August 30 and do count under the August 30 window;
4. generic roster-status commands reject designated memberships;
5. the production adapter deterministically maps all five cutoff statuses without flattening;
6. a frozen reference-data test pins the 28/5/4 cutoff cohorts and proves all 28 exempt rows are E14;
7. legacy transaction manifests and Package A-F goldens remain exact.
