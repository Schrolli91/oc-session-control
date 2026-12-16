# Proposal

## Why

The "OpenCode Abo" block is only relevant while the current location reports a Go subscription, but it always starts expanded even when a free or third-party model is selected. Users who switch between paid Go models and free or third-party models cannot tell at a glance whether the allowance is relevant to the model in use. The block should stay hidden without a subscription, while its expanded state follows the model actually selected for the session. The usage payload also carries the workspace identity and usage page, which are currently thrown away.

## What Changes

- The "OpenCode Abo" block is rendered above the "Session Overview" divider only while the current location reports an OpenCode Go subscription with all three allowance windows. Without a subscription or readable limits no heading or contents are shown.
- The block's expanded state follows the main session's selected model: it expands while an OpenCode Go model is selected and collapses otherwise. A manual toggle still works and lasts until the selected model changes, at which point the automatic state applies again.
- The first line inside the expanded block is `Workspace: <name>`. The name is right-aligned, underlined, and clicking it opens the workspace usage page from the limits payload.
- While the block is shown, the three allowance rows and the legend render when expanded; a collapsed block shows only its heading.
- Existing behavior is preserved: equal meter lengths, threshold colors, elapsed markers, 60-second refresh, last-known values on a failed refresh, and clearing values when the session location changes.

## Capabilities

### New Capabilities

<!-- None. -->

### Modified Capabilities

- `oc-session-control`: the Go allowance block is shown only while a Go subscription is available, its expanded state follows the selected model, and it shows a clickable workspace line.

## Impact

- `src/dashboard.tsx`: subscription-gated block visibility and expanded state, workspace line wiring, open-URL callback.
- `src/dashboard-components.tsx`: collapsible header stays; new workspace row component.
- `src/usage-limits.mjs`: expose the workspace identity and openable URL from the limits payload.
- `src/tui.tsx`: pass an opener that uses the existing `open` dependency.
- `src/dashboard.test.mjs`, `src/usage-limits.test.mjs`: render and unit coverage for the new states.
- `README.md`: describe the subscription-gated header, model-driven expansion, and workspace link.
- `openspec/specs/oc-session-control/spec.md`: requirement delta for the block.
