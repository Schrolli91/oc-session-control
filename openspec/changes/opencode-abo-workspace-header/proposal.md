# Proposal

## Why

The "OpenCode Abo" block currently exists only while the location reports a Go subscription, and it always starts expanded. Users who switch between paid Go models and free or third-party models cannot tell at a glance whether the allowance they see is even relevant to the model in use, and the block vanishes completely when no subscription is reported. The header should be a stable part of the sidebar, and its expanded state should follow the model actually selected for the session. The usage payload also carries the workspace identity and usage page, which are currently thrown away.

## What Changes

- The "OpenCode Abo" heading is always rendered above the "Session Overview" divider, regardless of subscription state or whether limits could be read.
- The block's expanded state follows the main session's selected model: it expands while an OpenCode Go model is selected and collapses otherwise. A manual toggle still works and lasts until the selected model changes, at which point the automatic state applies again.
- The first line inside the expanded block is `Workspace: <name>`. The name is right-aligned, underlined, and clicking it opens the workspace usage page from the limits payload.
- The three allowance rows and the legend only render when all three windows are available; a collapsed or unavailable block still shows the heading.
- Existing behavior is preserved: equal meter lengths, threshold colors, elapsed markers, 60-second refresh, last-known values on a failed refresh, and clearing values when the session location changes.

## Capabilities

### New Capabilities

<!-- None. -->

### Modified Capabilities

- `oc-session-control`: the Go allowance block is always visible, its expanded state follows the selected model, and it shows a clickable workspace line.

## Impact

- `src/dashboard.tsx`: heading and expanded state, workspace line wiring, open-URL callback.
- `src/dashboard-components.tsx`: collapsible header stays; new workspace row component.
- `src/usage-limits.mjs`: expose the workspace identity and openable URL from the limits payload.
- `src/tui.tsx`: pass an opener that uses the existing `open` dependency.
- `src/dashboard.test.mjs`, `src/usage-limits.test.mjs`: render and unit coverage for the new states.
- `README.md`: describe the always-visible header and workspace link.
- `openspec/specs/oc-session-control/spec.md`: requirement delta for the block.
