# Proposal

## Why

A subagent's finished status (green check, red `×`, yellow abort dot) disappears and falls back to the gray idle dot after the user switches the displayed session or tab and later returns to the main session. The existing spec already promises that results stay visible "until the next execution starts", but the implementation ties the stored execution results to the currently displayed session family and wipes them on every family switch, so old subagents lose their status during a running session.

## What Changes

- Execution results (success / abort / error) persist for the whole plugin lifetime instead of being pruned when the displayed session family changes.
- Execution starts and finishes are recorded for every session whose execution events the tracker observes, including sessions outside the currently displayed family, so subagents that finish while another session or tab is displayed still get their result stored.
- Executing (running) marks stop being pruned on family switches as well; they are cleared by the matching finish event, which is now always recorded.
- The finish-order map used for "most recently finished first" sorting keeps its insertion-order semantics; retention must not disturb that order.
- Bounded retention: stored results are evicted only by an oldest-first cap (or tracker disposal), never by a family change.
- No persistence across OpenCode restarts: results reset when the TUI exits, as today.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `oc-session-control`: the "Show agent status" requirement changes so a known execution result remains displayed until that same session starts a new execution, regardless of which session or tab was displayed in between; finish events outside the currently displayed family must still be recorded.

## Impact

- `src/session-tracker.ts`: remove execution-state pruning from family changes (`pruneSnapshots` only prunes render snapshots), record all observed `trackExecution` events without the family gate while keeping the family gate in `refreshEvent`, add the retention cap.
- `src/agents.mjs`, `src/view-model.mjs`, `src/dashboard.tsx`: no behavior change expected; status derivation and finish-order sorting stay as they are.
- `src/session-tracker.test.mjs`: the pruning and out-of-family gating tests are rewritten to the new retention behavior; new tests cover switch-away/switch-back, unobserved finishes, and the retention cap.
- No public API, dependency, or host-interface changes.
