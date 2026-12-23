# Tasks

## 1. Dependency Alignment

- [x] 1.1 Run a clean install so `node_modules` matches the existing lockfile, and verify `npm ls --depth=0` reports no invalid installed packages (for example `@opencode/plugin` 2.5.1 and `@opentui/*` 0.9.17 instead of the stale versions)
- [x] 1.2 Update `package.json` and the lockfile to `@opencode/plugin` 2.6.7 and to `@opentui/core` and `@opentui/solid` 0.9.18, then verify `npm install` succeeds and `npm ls @opencode/plugin @opentui/core @opentui/solid --depth=0` shows those exact versions
- [x] 1.3 Update `babel-preset-solid` to 1.9.19 in `package.json` and the lockfile, then verify `npm install` succeeds and `npm ls babel-preset-solid --depth=0` shows 1.9.19
- [x] 1.4 Rebuild `dist/` and run the repository's full verification order (`npm run build`, then `node --conditions=browser --experimental-ffi --test "src/**/*.test.mjs"`, then `npm run check`) to confirm a green baseline on the aligned toolchain before changing behavior

## 2. Diagnosis

- [x] 2.1 Reproduce the bug in an OpenCode 2.6.7 TUI in a fresh session and an executing session with temporary local diagnostics that record whether `row().status` is `"question"` from pending-input data or another status whose glyph renders as `?`; verify the observation identifies the data path or the rendering path
- [x] 2.2 Add a failing regression test that reproduces the reported fresh-session question-mark behavior for the chosen path (unit test for status derivation/tracker state, or headless render test for the status glyph under `@opentui/*` 0.9.18); verify the test fails before the fix and passes after it

## 3. Fix

- [x] 3.1 Normalize pending-input detection so only a non-empty host permission array or non-empty host question-form array counts as pending input, while `undefined`, `null`, and malformed/non-array values count as absent; verify unit tests cover each shape and that `getAgentStatus` only returns `"question"` for actual pending input
- [x] 3.2 Stop pending-input checks from reusing stale cached host values when the host returns a cleared or missing list (especially OpenCode 2.6's `undefined` after empty-write skipping); verify tracker/view-model tests show the status leaving `"question"` after pending input settles even when the host returns no fresh empty array
- [x] 3.3 Ensure a fresh session with no pending input and no execution renders the gray idle dot and that running/finished/failed/idle statuses display their documented glyphs under `@opentui/*` 0.9.18; if diagnosis selected the rendering path, apply the glyph/rendering fix and verify the headless render test passes for every status
- [x] 3.4 Preserve status priority, execution-result retention, and subagent ordering behavior; verify the existing status/order and family-refresh tests still pass without changed expectations

## 4. Verification

- [x] 4.1 Run the full repository checks in order (`npm run build`, `node --conditions=browser --experimental-ffi --test "src/**/*.test.mjs"`, `npm run check`) and verify all pass with the new regression tests included
- [x] 4.2 Manually verify in OpenCode 2.6.7 that a fresh session shows idle/working status and an agent run transitions correctly without a permanent question mark; record the observed result in the change notes

## Verification notes

- OpenCode 2.6.7 TUI on the aligned toolchain: a session with transcript messages showed the gray idle dot (`●`) instead of `?`; sending a prompt transitioned through the blue spinner (`⠋`) to the green success check (`✓`). Before the fix, the same session showed status `"question"` (`?`) as soon as messages existed.
- Repository verification: `npm run build` passed, 181/181 tests passed with Node 26.4.0 plus FFI/browser conditions, and `npm run check` passed.

## Workflow follow-up

- Archive the change after review and merge when the project requirements are satisfied.
