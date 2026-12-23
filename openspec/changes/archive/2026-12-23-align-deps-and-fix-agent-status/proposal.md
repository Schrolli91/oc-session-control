# Proposal

## Why

Since OpenCode 2.6 (the current host is 2.6.7), the agent status icons in the sidebar show a question mark instead of the real execution state, including in fresh sessions with no pending permission or question. At the same time, the repository's local dependency state is stale: `@opencode/plugin` is installed at 2.3.2 instead of the declared 2.5.1, `@opentui/*` are installed at 0.8.4 instead of 0.9.17, and the declared versions are behind the host runtime that ships with OpenCode 2.6.7.

## What Changes

- Synchronize the repository's installed and declared dependencies before diagnosing: run a clean install, align `@opencode/plugin` with the OpenCode 2.6.7 host, align `@opentui/core` and `@opentui/solid` with the host's OpenTUI version, and take the pending `babel-preset-solid` update.
- Reproduce and isolate the status-icon defect against the aligned toolchain and OpenCode 2.6.x host data (host data API, client store, and rendering path).
- Fix the status derivation so the sidebar shows pending input only when the host actually reports a pending permission or question, and otherwise shows working, result, or idle state as specified.
- Make status and host-data reads resilient to OpenCode 2.6 client behavior (missing or empty host values, stale cached snapshots, and status glyph rendering).
- Add regression coverage for the OpenCode 2.6 status and rendering behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-list`: The "Show agent status" requirement is clarified so pending input is shown only for an actually pending host permission or question; missing or empty host data must not be treated as waiting input, and status icons must remain accurate on OpenCode 2.6.x.
- `dashboard-runtime`: The "Keep the dashboard available when host data is incomplete" requirement additionally covers absent host permission/form lists and stale cached host snapshots, which must not fabricate a waiting-input state.

## Impact

Affected files: `package.json`, `package-lock.json`, `src/dashboard.tsx`, `src/session-tracker.ts`, `src/agents.mjs`, `src/view-model.mjs`, `src/theme.mjs`, `src/dashboard-components.tsx`, and their tests. Affected runtime: OpenCode 2.6.7 TUI host with `@opentui/core`/`@opentui/solid` 0.9.18. No public API breaks are planned; the status icons keep their documented meanings.
