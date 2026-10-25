# 2026 Preseason Cutdown Deadline Design

## Intent

Make the August 30 final roster reduction an authoritative simulation gate instead of a date the calendar can silently pass while a club remains over its roster limit or carries expired preseason list state.

## Selected architecture

Keep cutdown decisions in existing transaction commands. Add one neutral compliance function in `rosterCalendar.ts` and consult it from `AdvanceDays` only when a declared `nfl_2026_preseason_designations_v1` policy would be crossed.

The calendar may advance **to** August 30 so the user/CPU can perform cutdown work that day. It may not advance **past** August 30 until every organization is compliant on the deadline date.

## Deadline compliance

For each organization on the check date:

- active, reserve and practice-squad counts must be within the ruleset limits effective that date;
- `active+pup` is unresolved and blocks advancement;
- `active+nfi` is unresolved and blocks advancement;
- any `international_exempt` membership is unresolved because the offseason exemption expires at final reduction;
- `reserve+pup` and `reserve+nfi` are legal final-reduction states.

The function reports deterministic structured problems sorted by organization/player so UI and CPU layers can explain exactly what remains.

## Calendar semantics

- If the ruleset has no designation policy, legacy `AdvanceDays` behavior is unchanged.
- If a command's target date is on/before final reduction, the deadline gate does not run.
- If a command would cross beyond final reduction, compliance is evaluated at the final-reduction date.
- If the world is already later than the deadline (for example a migrated/recovered save), compliance is evaluated at the current simulation date so the save can repair its current state instead of being permanently trapped by historical state.
- Rejection happens before RNG creation or development advancement, so failed attempts consume nothing.

## Non-goals

- choosing whom the CPU cuts;
- automatically moving PUP/NFI players;
- automatically clearing international exemptions;
- creating waivers/releases/trades;
- regular-season PUP/NFI return windows;
- enforcing Week 1 practice-squad formation.

## Acceptance

1. Aug. 29 -> Aug. 30 remains legal with unresolved cutdown work.
2. Any attempt to advance past Aug. 30 rejects when a club is over a roster limit or has unresolved active PUP/NFI/international-exempt state.
3. After legal list transitions and roster reduction, advancement succeeds.
4. Reserve/PUP and Reserve/NFI do not block.
5. A ruleset without the policy preserves legacy calendar behavior.
6. Rejection leaves world fingerprint, RNG draws, event chain and revision untouched.
7. Package A-F goldens remain exact.
