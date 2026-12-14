# Tasks

## 1. Shared policy and cleanup

- [x] 1.1 Add `src/cache-policy.mjs` with `CACHE_FRESH_WINDOW_MS` and `CACHE_AGING_WINDOW_MS`, import them in `src/dashboard-timers.mjs` and `src/usage.mjs`, and keep `cacheTtlStatus` behavior unchanged; verify `src/usage.test.mjs` and `src/session-tracker.test.mjs` still pass.
- [x] 1.2 Export one `locationKey` helper from `src/agents.mjs` and use it in `src/dashboard.tsx`, `src/session-tracker.ts`, and `src/tui.tsx`; verify `npm run check` and the dashboard/session-tracker suites pass.
- [x] 1.3 Remove the unused `getContextFill` and `getModelName` producers, import `contextFillColor` directly from `src/theme.mjs` in `src/dashboard-components.tsx`, remove the duplicate `loadedSkills` row field, and remove or use `skillSummary.totalCount`; verify the affected unit tests pass and `npm run check` reports no unused-code regressions.
- [x] 1.4 Translate the two German skip messages in `src/dashboard.test.mjs` to English; verify a source grep finds no German skip text and the dashboard suite still passes with FFI.

## 2. Fail-closed family cache rate

- [x] 2.1 Add `completeCacheHitRate(input, cacheRead, cacheWrite)` to `src/usage.mjs` and unit tests for complete counters, a missing cache-write counter, a missing input or cache-read counter, and zero counters; verify in `src/usage.test.mjs`.
- [x] 2.2 Use `completeCacheHitRate` for the “Cache” heading summary in `src/dashboard.tsx`, leaving `sessionCacheStats` and `lastCacheCallStats` on the existing per-call convention; verify `src/usage.test.mjs` and `src/dashboard.test.mjs` pass.
- [x] 2.3 Add a dashboard render test where the aggregated family counters are missing `cacheWrite` while an agent has complete counters: the heading shows `—`, the per-agent rate stays visible, and no rate is computed with an implicit zero; verify with the full FFI test command.

## 3. Family-scoped refresh

- [x] 3.1 Guard `refreshEvent` in `src/session-tracker.ts` so only active-family sessions refresh, plus the new child named by an event whose parent is active, while still allowing events before the family is known; verify with new tests in `src/session-tracker.test.mjs`.
- [x] 3.2 Add session-tracker tests for an unrelated usage event, an unrelated permission event, an active root event, and an active-parent/known-child event; verify no host sync, history load, invalidation, or form refresh occurs for the unrelated session and the parent/child path still syncs both.
- [x] 3.3 Add a test that switching the active family updates the guard so events for the new root refresh; verify with `src/session-tracker.test.mjs`.

## 4. Malformed pricing resilience

- [x] 4.1 Normalize `getModelCostTiers` in `src/models.mjs` to return only object entries and add tests for `null`, `undefined`, primitive, and valid entries; verify `src/models.test.mjs`.
- [x] 4.2 Harden `formatModelDetails` in `src/model-details.mjs` for malformed cost entries and a missing model reference; verify the dialog text shows unavailable rates instead of throwing in `src/model-details.test.mjs`.
- [x] 4.3 Add an `aggregateUsage` savings test with a malformed cost catalog and confirm the estimate is unavailable rather than throwing; verify `src/usage.test.mjs`.
- [x] 4.4 Add a dashboard click test that opens model details for a model with a malformed catalog, captures the alert message, and confirms the sidebar still renders; verify with the full FFI test command.

## 5. Go limits client fallback

- [x] 5.1 Add `resolveUsageLimitsClient(client)` to `src/usage-limits.mjs` and unit tests for newer-preferred, newer-present-without-limits, legacy-only, and neither-usable cases; verify `src/usage-limits.test.mjs`.
- [x] 5.2 Use the resolver in the Go limits effect in `src/dashboard.tsx` and call `limits` on the selected client object so the receiver is preserved; verify the existing Go dashboard tests still pass.
- [x] 5.3 Add a dashboard render test with `experimental.usage` present but lacking `limits` and a working legacy client: the Go block renders with the legacy payload; verify with the full FFI test command. Add the neither-usable case if it is not already covered.

## 6. Exception-safe interactions and skill insertion

- [x] 6.1 Extract the picker state machine from `src/tui.tsx` into `src/skill-insertion.mjs` behind a small host adapter (focus listener, frame callback, timer, prompt/filter predicate, route, dispatch, skill list, warn) and keep the dispatch sequence unchanged; verify normal insertion with a new `src/skill-insertion.test.mjs`.
- [x] 6.2 Declare the picker timer before `stop`, track whether the frame callback was actually registered, and wrap listener registration in cleanup-on-failure handling; verify tests for a synchronous focus callback before the timer exists, cleanup before frame registration, and listener-registration failure.
- [x] 6.3 Catch rejected model-details dialog promises in `src/dashboard.tsx`; add a dashboard test with an `alert` function that rejects and confirm the sidebar remains usable with no unhandled rejection.
- [x] 6.4 Wire `src/tui.tsx` to the extracted insertion module and remove the now-unused local location helper and import; verify `npm run build` and `npm run check` pass.

## 7. Verification entry point and documentation

- [x] 7.1 Add `test:full` (browser conditions plus FFI flag) and `verify` (build, full tests, check) scripts to `package.json`; verify both commands run locally on Node 26.4.
- [x] 7.2 Update the README development section to use the documented full order and state the Node 26.4/FFI requirement plus the quick-test limitation; verify the commands in the README run as written.
- [x] 7.3 Update `.github/workflows/test.yml` and `.github/workflows/release.yml` to use the full test script; verify the workflow files reference the script and the script itself passes locally.
- [x] 7.4 Run the full order (`npm run build`, the full FFI test command, `npm run check`) and confirm all 141+ tests pass with no skips caused by missing FFI.

## 8. Integration checks

- [x] 8.1 Run `npm pack` and confirm the tarball contains `package/dist/tui.js`; verify with the same `tar -tzf` check used in CI.
- [x] 8.2 Review `git diff` for scope: only intended source, tests, and workflow/docs changes; confirm `dist/` stays generated and uncommitted.
- [x] 8.3 Re-run the full verification after the final diff and confirm no unhandled rejections, open handles, or skipped render tests remain.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result and synced main spec.
