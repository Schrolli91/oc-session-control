# Design

## Context

See proposal.md — Why. The plugin runs inside OpenCode's TUI and reads agent state through `context.data` (`session.permission.list`, `session.form.list`, `session.status`, `session.get`, and execution events). The sidebar renders `getAgentStatus(...)` from `src/agents.mjs` via `buildDashboardRows` in `src/view-model.mjs` and `AgentEntry` in `src/dashboard-components.tsx`. `context.data.session` is wrapped by `retainedAPI` in `src/session-tracker.ts`, which intentionally keeps the last defined value when a host read returns `undefined`.

OpenCode 2.6.7 ships `@opentui/core`/`@opentui/solid` 0.9.18 and `@opencode/plugin` 2.6.7; its plugin-facing API and `sidebar.content` slot are unchanged from 2.5.1, but its client data layer now skips writing empty permission/form sync results (leaving `undefined` instead of `[]`) and has a permission-hydration race, while form-hydration gained a race guard. The repository's installed `node_modules` is stale against its own lockfile, so any build or test currently exercises mismatched packages.

## Goals / Non-Goals

**Goals:**
- Reproduce and fix the "always question mark" status display on OpenCode 2.6.x, including fresh sessions.
- Make pending-input detection and cached host reads safe when the host returns missing/empty/undefined data.
- Align declared and installed dependencies with the OpenCode 2.6.7 host before diagnosing, and keep the full verification order green.

**Non-Goals:**
- Redesigning the sidebar layout, status icons, or status priority ordering.
- Changing status semantics for pending input, running, finished, or idle states beyond making them accurate on the host.
- Upgrading major toolchain versions (`@babel/core` 8, TypeScript 7, `solid-js` 2) in this change.

## Decisions

### Align dependencies first

Run a clean install to make `node_modules` match the lockfile, then update and lock:
- `@opencode/plugin` 2.5.1 → 2.6.7 (matches host package version and types).
- `@opentui/core` and `@opentui/solid` 0.9.17 → 0.9.18 (exact versions OpenCode 2.6.7 bundles; do not jump to npm-latest 0.9.19 yet).
- `babel-preset-solid` 1.9.16 → 1.9.19 (minor, already pending via Dependabot).

Leave `@babel/core`, `typescript`, and `solid-js` on their current majors. Rebuild `dist/` afterward; render tests must run against 0.9.18 to match the host. Rationale: the stale install invalidates any diagnosis, and matching the host avoids chasing version-skew artifacts. Alternate rejected: fixing the status bug first without syncing packages, which could mask or misattribute the failure.

### Diagnose by separating host data from rendering

In an OpenCode 2.6.7 TUI with the rebuilt plugin, observe a fresh session and an executing session:
1. Determine whether `row().status` is `"question"` (data path) or another status whose glyph renders as `?` (rendering path).
2. If data path: log host reads (`permission.list`, `form.list`), `isExecuting`, execution result, and the plugin's retained values for the same session.
3. If rendering path: render the same status rows with a focused headless test against `@opentui/core` 0.9.18 to confirm whether the glyph or JSX output changes.

Use temporary local diagnostics only; do not commit logging. The result selects the fix branch below.

### Fix data path: pending input must mean an actual pending host entry

Keep `hasPendingQuestion` as the only producer of `"question"`, but:
- Normalize host permission/form results: only a non-empty array counts as pending input; `undefined`, `null`, or malformed/non-array values count as absent.
- Stop serving stale cached permission/form values as pending input. The tracker's retention cache exists to stabilize UI values, but for pending-input checks it must not resurrect a cleared non-empty list when the host returns `undefined` after OpenCode 2.6's empty-write skip. Either bypass retention for the pending-input derived reads or invalidate/update the cached key on explicit empty results (prefer deriving pending-input state from the host store directly and treating missing as empty).
- Preserve existing single-source status precedence and execution-result retention; refresh/sync behavior for families stays as specified.

### Fix rendering path only if 0.9.18 proves responsible

If the status glyphs themselves render as `?` under 0.9.18, adjust the status glyph construction/rendering in `src/dashboard-components.tsx` (and/or `@opentui` usage) rather than changing status semantics, and cover every status glyph in the render test. Keep documented icon meanings from the `agent-list` spec.

### Tests as executable spec

Add unit tests for `getAgentStatus`/`buildDashboardRows`/tracker normalization around fresh sessions, missing lists, cleared values, and real pending input; add or update headless render assertions in `src/dashboard.test.mjs` that verify status glyphs for each state under the built `dist/`. Run the repository's full order: `npm run build` → `node --conditions=browser --experimental-ffi --test "src/**/*.test.mjs"` → `npm run check`.

## Risks / Trade-offs

- [Cannot reproduce inside an automated environment because the defect depends on a live OpenCode TUI host] → isolate with pure unit tests for all host-data shapes and headless render tests; verify manually in OpenCode 2.6.7 before finishing.
- [The upstream client store or hydration race is the real source] → the plugin must fail closed (missing data means no pending input) and must not rely on host-internal race fixes; document any remaining host limitation if it cannot be fixed plugin-side.
- [Dependency bump changes rendering/test snapshots] → update only the versions above, rebuild `dist/`, and run the full render suite; revert unrelated snapshot churn.

## Migration Plan

No persisted data or public API migration. Users install the updated release and restart OpenCode. Rollback is reverting the dependency bump and fix commit.

## Open Questions

None blocking; the diagnostic branch in the implementation decides whether changes land in data handling, glyph rendering, or both.
