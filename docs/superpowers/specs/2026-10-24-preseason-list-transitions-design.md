# 2026 Preseason List Transitions Design

## Intent

Turn the August 5 PUP/NFI/international-exempt designations from static seed labels into authoritative preseason roster decisions without overloading generic roster-status moves or inventing regular-season return rules.

## Evidence and scope

The frozen production seed can contain Active/PUP, Active/NFI and international-exempt memberships. The 2026 NFL calendar requires clubs at the August 30 final reduction to resolve Active/PUP and Active/NFI by moving the player to the matching reserve list, releasing/waiving/trading through existing transaction paths, or continuing to count the player on the Active List. The offseason international exemption expires at final reduction.

Active/PUP may be removed during training camp. This slice treats removing the list designation as a roster/legal action only; it does not manufacture a medical clearance. Existing medical state remains separately authoritative.

## Selected architecture

Keep `roster_status_v1` unchanged and add a dedicated `roster_designation_transition_v1` proposal/commit path.

Supported actions:

- `pup_clear_to_active`: `active+pup -> active` with no designation;
- `nfi_clear_to_active`: `active+nfi -> active` with no designation;
- `pup_to_reserve`: `active+pup -> reserve+pup`;
- `nfi_to_reserve`: `active+nfi -> reserve+nfi`;
- `international_exempt_clear`: `active+international_exempt -> active` with no designation.

Release, waiver and trade remain owned by their existing transaction paths. This command never terminates contracts, transfers rights, or creates a new designation.

## Timing policy

Transaction season rules may declare an optional `rosterDesignationPolicy` with version `nfl_2026_preseason_designations_v1` and exact `finalReductionDate`.

For the production 2026 ruleset the date is `2026-08-30`.

- PUP/NFI clear-to-active is legal whenever the matching Active designation exists.
- PUP/NFI to reserve is legal only on or after the declared final-reduction date.
- international-exempt clear is legal only on or after the declared final-reduction date.
- a ruleset without the policy cannot execute the new transition command; legacy behavior otherwise remains unchanged.

The command does not infer legality from a 53-player limit or from `internationalExemptCountsAgainstActive`.

## Mutation and authority

The transition uses the existing roster proposal category and shared authorized-domain commit gate. It closes the current membership the day before the new one begins and opens a new membership on the current simulation date. Contract rights are byte-identical.

The protected-change identity is `{ kind: 'roster_designation', action }`, so owner constraints can forbid the exact list move independently of generic roster-status constraints.

A membership that began today cannot transition again that day. Wrong current designation, wrong bucket, missing rights, stale proposal, missing execute authority, protected constraints and destination-capacity failures all reject before mutation.

## Capacity

`pup_to_reserve` and `nfi_to_reserve` must have room in the reserve bucket on the transition date. Clear-to-active actions do not consume a new active slot because the player already occupies the active bucket; international-exempt clearing can increase the counted active total before final reduction, which is why that action is not legal until the final-reduction date when the exemption expires and counting policy has already flipped.

## Medical boundary

Clearing PUP/NFI does not write or alter `MedicalState`. If an open medical episode independently limits the player, game-day/workload gates continue to enforce that state. This prevents the roster command from pretending to be a medical clearance decision.

## Non-goals

- Reserve/PUP or Reserve/NFI return-to-practice/activation windows during the regular season;
- Reserve/Injured or designated-to-return mechanics;
- failed-physical/NFI waiver designations;
- automatic CPU cutdown strategy;
- automatic calendar blocking at the Aug. 30 deadline;
- medical diagnosis or clearance generation.

## Acceptance

1. The new ruleset policy parses fail-closed and legacy manifests remain structurally unchanged when omitted.
2. All five actions mutate membership deterministically and preserve rights.
3. Reserve placement and exemption expiry reject before the final-reduction date.
4. Wrong designation/action, same-day double transition and full reserve capacity reject without mutation.
5. The shared authority/proposal/receipt/protected-constraint path is preserved.
6. Package A-F goldens remain exact.
