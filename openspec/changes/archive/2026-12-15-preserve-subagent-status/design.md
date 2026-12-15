# Design

## Context

See `proposal.md` (Why) and `specs/oc-session-control/spec.md` (requirements) for motivation and behavior.

Today `src/session-tracker.ts` keeps two reactive execution-state signals: `executingSessionIDs` (running marks) and `executionResults` (finish results, insertion-ordered by finish sequence). Both are pruned by `pruneExecutionState` on every `sessionFamily()` call, which rebuilds `activeSessionIDs` from the *currently displayed* session's family. `trackExecution` also drops execution events for sessions outside that family. The dashboard derives status icons solely from these signals plus per-session status/permission/form reads (`getAgentStatus`), so a family switch — clicking into a subagent, switching tabs or sessions — erases recorded results, and finished subagents fall back to the gray idle dot when their rows are displayed again.

## Goals / Non-Goals

**Goals:**

- Recorded execution results survive any displayed-session or tab switch for the whole plugin lifetime.
- Finish events are recorded even while a session outside the finishing session's family is displayed.
- Retention stays bounded in memory; finish-order sorting semantics are preserved.
- Host refresh work (`refreshSession`/`refreshEvent`) keeps its existing family gating — only recording and retention change.

**Non-Goals:**

- Persisting results across OpenCode restarts (user decision: in-memory for the TUI run is enough).
- Changing status icons, status priority, or the subagent sort order.
- Tracking pending questions (permissions/forms) for sessions outside the displayed family.

## Decisions

1. **Stop pruning execution state on family changes.** `pruneSnapshots` keeps pruning the render-data snapshots (`sessionSnapshots`, `familySnapshots`) but no longer touches `executingSessionIDs` or `executionResults`. Alternative — prune only when the host reports a session deleted — rejected: the tracker has no such event, and results are already bounded (decision 3). Snapshot pruning is unrelated to the bug and stays as-is.

2. **Record every execution event, ungated.** `trackExecution` drops the `activeSessionIDs.has(id)` condition and records all `session.execution.*` events; `refreshEvent` (the actual host-work trigger) keeps its family gate. Rationale: the gate protected against unwatched sessions, but the dashboard can only ever display family sessions, and recording a foreign session's result is harmless and capped. Alternative — keep an "ever observed" session set and record only those (with parentID resolution for new children) — rejected: extra state for no observable difference, since undisplayed results are never read.

3. **Bounded eviction, oldest-first, cap of 100.** After recording a finish, if `executionResults` exceeds 100 entries, delete the oldest entries (first keys in insertion order) until at most 100 remain. Insertion order already encodes finish recency, which `buildDashboardViewModel` relies on for the "most recently finished first" sort — an LRU-on-read would corrupt that ordering, so insertion-order eviction is the only correct scheme. `executingSessionIDs` needs no cap: entries are removed by the matching finish event and the set is bounded by concurrently running sessions.

4. **No display-side changes.** `getAgentStatus`, `buildDashboardRows`, and `buildDashboardViewModel` are untouched: with retained results, the existing derivation and finish-order sorting already produce the specified behavior.

## Risks / Trade-offs

- [Results from sessions of other projects sharing the service get recorded] → They are never displayed (rows come from the displayed family), but they can consume cap slots and evict older results of displayed families if more than 100 such finishes arrive. Accepted as rare and bounded.
- [Stale spinner if a finish event never arrives (host killed mid-run)] → Same exposure as today for the displayed family; `session.status` events still refresh the row, and the mark clears at the latest on tracker disposal.
- [A redisplayed session shows an old result from earlier in the run] → Intended per spec: a result stays visible until that session starts a new execution.

## Migration Plan

In-memory-only change with no data format or host-interface impact; deploy by normal plugin update and roll back by reverting the commit.
