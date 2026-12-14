# Design

## Context

See `proposal.md` for the motivation. The current state:

- `src/agents.mjs` sorts subagents with `sortSubagentsByActivity`: status priority `question`, `working`, `error`, `complete`, `aborted`, `idle`, preserving the input order inside each group. `sortSubagentSessionIDs` wraps it.
- `src/view-model.mjs` builds `subagentIDs` from `sortSubagentSessionIDs(subagentRows)` without additional state.
- `src/session-tracker.ts` keeps `executionResults` as a `Map` signal. `trackExecution` deletes an entry when an execution starts and sets it when an execution succeeds, fails, or is interrupted. Map insertion order therefore records finish recency, and `pruneExecutionState` keeps that order for the retained family.
- `src/dashboard.tsx` passes `executionResults()` to rows for status, but not to the view model for ordering.
- Subagents that were already finished or idle before the plugin observed them have no entry in `executionResults`; their real finish time is unknown.

## Goals / Non-Goals

**Goals:**
- Keep active subagents above finished ones.
- Make the finished block a stable newest-first history of observed finishes.
- Keep a finished row in place across successful, failed, aborted, and idle status changes.
- Keep the ordering deterministic for tests and independent of wall-clock ties.

**Non-Goals:**
- No persisted finish history across plugin restarts or session switches.
- No timestamp display, status-icon change, or cost/context change.
- No change to the main session's first position or to active-subagent priority (`question` before `working`).

## Decisions

### Reuse the execution-result order as the finish sequence

`executionResults` already receives exactly one entry per observed finish and removes it again when an execution starts. Its insertion order is the finish order. `trackExecution` deletes and re-inserts on a finish (`next.delete(id)` before `next.set(id, result)`), so a repeated finish without a fresh start also moves to the newest position. `buildDashboardViewModel` derives a finish index from `executionResults.keys()` and passes it to the sorter; the dashboard supplies `executionResults()`.

Alternative: store `Date.now()` per session. Rejected because equal timestamps would need a tiebreak anyway and the event order is the actual order. Alternative: add a separate `finishedSessionIDs` signal. Rejected because it duplicates the existing map and would need the same pruning.

### Active priority, then finish recency, then stable family order

The comparator:

```text
question -> 0, working -> 1
if both active: compare priority
if one active: active first
if both finished and both have a finish index: higher index (newer) first
if one has an index: it comes first
otherwise: equal, so the stable sort keeps family order
```

Subagents without an index are already finished or idle from before observation; they sit below every observed finish in family order. `Array.prototype.sort` is stable in Node, so equal rows keep the order supplied by the family.

Alternative: one shared finished bucket in family order. Rejected because the user wants the freshest finish on top. Alternative: sort by status priority but freeze rows after the first finish. Rejected because it needs extra per-session state and still leaves the initial finished order ambiguous.

### Keep the view model pure

The finish index is passed into `buildDashboardViewModel` and the sorter; no module-level mutable state and no side effects in memos. Tests can pass an explicit `Map` in the exact order the tracker would produce.

## Risks / Trade-offs

- Map insertion order is implicit → pin it with a tracker test that asserts key order after start/finish/re-finish and a comment at the update site.
- A plugin restart loses finish recency → finished rows fall back to family order at the bottom until they finish again. This is acceptable because the historical finish time is unavailable.
- Active subagents can still reorder among themselves → intended; only finished rows are stabilized.
- Pruning a family removes its results → retained entries keep their order, and newly observed finishes join after them, consistent with the recency rule.

## Migration Plan

No data or configuration migration. Reverting the commit restores status-priority ordering.

## Open Questions

None.
