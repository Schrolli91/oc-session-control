# Proposal

## Why

Finished subagent rows currently reorder by status priority. Whenever another subagent finishes, rows jump between the failed, successful, aborted, and idle groups, so the user loses track of the rows they were watching. A stable finished order keeps the family readable while it runs.

## What Changes

- Keep subagents waiting for input or running above all finished subagents, preserving the existing question-before-working order.
- Order finished subagents by finish recency: the most recently finished subagent sits directly below the active subagents, older finished subagents follow.
- Keep a finished subagent at its position when its status changes between complete, failed, aborted, and idle.
- Return a resumed subagent (running or waiting for input) to the active block; when it finishes again, it reappears at the top of the finished block.
- Keep subagents that were already finished or idle when first observed at the bottom in family order, because their finish time is unknown.
- Do not change status icons, cost or context rows, navigation, or the main session's first position.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `oc-session-control`: subagent ordering changes from status-priority ordering to active-first ordering followed by finish-recency ordering.

## Impact

- `src/agents.mjs`: subagent sorting accepts the observed finish sequence.
- `src/view-model.mjs`, `src/dashboard.tsx`: pass the execution-result order into the view model.
- `src/session-tracker.ts`: a repeated finish moves the session to the end of the result order.
- Tests: `src/agents.test.mjs`, `src/view-model.test.mjs`, `src/session-tracker.test.mjs`, `src/dashboard.test.mjs`.
- Main spec: `openspec/specs/oc-session-control/spec.md` after archive.
