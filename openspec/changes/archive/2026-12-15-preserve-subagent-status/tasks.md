# Tasks

## 1. Retain execution state across family changes

- [x] 1.1 Stop pruning `executingSessionIDs` and `executionResults` in `pruneSnapshots` (snapshot pruning stays), and rework the tests "prunes execution state for sessions no longer in the active family" and "keeps retained execution-result order when pruning a family" in `src/session-tracker.test.mjs` into retention tests that switch the family away and back and assert results, running marks, and finish order survive. Verify with `npm test`.
- [x] 1.2 Remove the `activeSessionIDs.has(id)` recording gate in `trackExecution` (keep the family gate in `refreshEvent`) and add a test in `src/session-tracker.test.mjs` that a `session.execution.succeeded` event arriving while another family is displayed still records the result and that `session.execution.started` marks a session outside the displayed family as executing. Verify with `npm test`.

## 2. Bound retention in the tracker

- [x] 2.1 Evict the oldest `executionResults` entries (first insertion-order keys) after a recorded finish so at most 100 results remain, and add a test in `src/session-tracker.test.mjs` that records more than 100 finishes and asserts exactly the 100 newest remain in finish order while `dispose()` still clears all execution state. Verify with `npm test`.

## 3. Full verification

- [x] 3.1 Run the repo's full check order from the repository root: `npm run build`, then `node --conditions=browser --experimental-ffi --test "src/**/*.test.mjs"`, then `npm run check`; verify all three pass, including the dashboard render tests.
- [x] 3.2 Manual smoke check in a live OpenCode session: let a subagent finish (green check), switch to another session or tab, return, and confirm the green check is still shown; confirm a subagent that finishes while another tab is open shows its result on return.
