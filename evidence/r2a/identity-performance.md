# R2A Identity Performance Evidence

## 2026-10-24 compact-roster portrait probe

Scope: Task 9 performance evidence for portrait-enabled roster scrolling. This is a host-side derivation/profile check plus source-level virtualization verification; it is **not** a substitute for the required physical-device/human visual acceptance.

### Portrait derivation profile

A disposable Vitest probe generated 5,000 distinct production-shaped person IDs and called `portraitPresentation` with `visual-dna-v1` for each identity. The probe was removed immediately after execution and did not mutate product code.

- 5,000 portrait presentations: **139.190 ms** total on the authorized Windows development machine.
- Mean host-side derivation cost: **0.027838 ms / portrait**.
- Result: derivation is far below a frame budget at the roster's bounded render batch size; profiling does **not** justify adding a cache at this point.

This follows the Task 7 rule to add caching only when profiling proves it necessary. A cache would add invalidation/state complexity without evidence of a current CPU bottleneck.

### Roster virtualization / render-path evidence

The production roster uses React Native `FlatList`, a stable `playerId` key, memoized `renderRosterRow`, `initialNumToRender={12}`, `maxToRenderPerBatch={12}`, and `windowSize={9}`. `RosterRow` is memoized and its portrait is routed through the shared memoized `PersonPortrait` component. Live scroll offset is held in a ref rather than React state, so the scroll handler does not force row/portrait rerenders.

Existing regression contracts cover the ref-only scroll path, controlled persistence boundaries, deterministic portrait identity, safe fallback, and the rule that portrait rendering cannot consume reference mappings or latent football truth.

### Remaining acceptance boundary

Task 9's aggressive-scroll requirement is now supported by host profiling and virtualization/source evidence, but final native performance acceptance remains open until a physical-device run captures actual frame/render behavior with portraits enabled. Do not label R2A production-ready from this artifact alone.
