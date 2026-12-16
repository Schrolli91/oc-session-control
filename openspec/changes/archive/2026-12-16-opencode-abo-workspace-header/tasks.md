# Tasks

## 1. Payload helpers

- [x] 1.1 Add `goLimitWorkspace(data)` to `src/usage-limits.mjs`: return `{ name, url }` with trimmed `workspace.name` falling back to `workspace.id`, and `url` only when `usageURL` parses as an absolute `http:`/`https:` URL; return `undefined` for missing or malformed workspace data. Verify with unit tests in `src/usage-limits.test.mjs` covering full, missing-name, missing/bad-URL, and malformed payloads.
- [x] 1.2 Add `isGoSubscriptionModel(modelRef)` to `src/usage-limits.mjs` (or `src/models.mjs`): true only when the provider id or canonical id is `opencode-go`. Verify with unit tests for `opencode-go`, `opencode`, third-party, alias/canonical, and missing input.

## 2. Subscription-gated Abo block and workspace line

- [x] 2.1 Add `WorkspaceRow` to `src/dashboard-components.tsx`: `Workspace:` left, name right-aligned and truncated to the remaining width; underline and click callback only when `url` is set, and the click handler stops propagation so it cannot toggle the header. Verify via a render test in `src/dashboard.test.mjs` that the line appears first in the block and that clicking the name calls the opener without changing the collapsed state.
- [x] 2.2 Rework `src/dashboard.tsx`: keep the limits payload as one signal, derive `goLimitRows(data.go)` and `goLimitWorkspace(data.workspace)`, render the `OpenCode Abo` block above `Session Overview` only while all three windows are available, gate rows/legend/workspace line on expanded state, and add an `openUsageURL` prop wired to `open(url).catch(() => {})` in `src/tui.tsx`.

## 3. Model-driven expanded state

- [x] 3.1 Add a `goModelSelected` memo from the main row's `modelRef`/`modelInfo` and a `createEffect` that sets `goLimitsCollapsed` to `!goModelSelected()`, so the block starts expanded for `opencode-go` models, collapses for free/third-party models, and reapplies on model changes while preserving manual toggles between changes. Verify with render tests covering both initial states, a manual toggle, and a model switch resetting the state.

## 4. Regression coverage and docs

- [x] 4.1 Update existing `src/dashboard.test.mjs` expectations for subscription-gated visibility (no-subscription case asserts the block is absent even for a Go model) and add scenarios for the workspace line (missing name, unusable URL, collapsed hiding it). Run `npm run build`, `node --conditions=browser --experimental-ffi --test "src/**/*.test.mjs"`, and `npm run check`.
- [x] 4.2 Update `README.md` feature bullets to describe the subscription-gated `OpenCode Abo` block, model-driven expansion, and the clickable workspace link, then verify the wording against the final rendering.

## Workflow follow-up

- Archive the change after implementation and review are complete.
- Note: widgets for `budgets` are out of scope and were deliberately excluded.
