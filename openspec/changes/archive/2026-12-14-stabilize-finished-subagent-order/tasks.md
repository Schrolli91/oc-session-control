# Tasks

## 1. Ordering

- [x] 1.1 Extend `sortSubagentsByActivity` and `sortSubagentSessionIDs` in `src/agents.mjs` with an optional finish index: active subagents first (`question` before `working`), then finished subagents newest-first, then unknown finished or idle subagents in family order; verify in `src/agents.test.mjs` with active priority, newest-finish-first, stable finished-status changes, and the unknown fallback.
- [x] 1.2 Derive the finish index from `executionResults` key order and pass it into `buildDashboardViewModel` from `src/dashboard.tsx`; verify in `src/view-model.test.mjs` with a known finish order, an unknown finished subagent, and an empty map.
- [x] 1.3 Delete and re-insert a session in `executionResults` on every finish in `src/session-tracker.ts`, so a repeated finish moves to the newest position; verify the key order after start, finish, and re-finish in `src/session-tracker.test.mjs`.
- [x] 1.4 Add a dashboard render test with one running and two finished subagents whose results arrived in sequence: the running row stays first, the newest finished row sits directly below it, and changing a finished result value leaves the row order unchanged; verify with the full FFI test command.

## 2. Integration checks

- [x] 2.1 Run `npm run build`, `npm run test:full`, `npm run check`, and `openspec validate stabilize-finished-subagent-order --strict`; confirm all tests pass with no skips.
- [x] 2.2 Review `git diff` for scope and confirm `dist/` stays generated and uncommitted.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result and synced main spec.
