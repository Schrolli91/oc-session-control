# Proposal

## Why

Users on an OpenCode Go subscription cannot see how much of their 5-hour, weekly, or monthly allowance is left without leaving the TUI. The sidebar already shows session costs and context usage, so the account-level allowance belongs there, next to the data it constrains.

## What Changes

- Add an “OpenCode Abo” block at the top of the sidebar, above the existing “Session Overview” divider, with a collapsible heading that starts expanded.
- Show three rows — `5h`, `We`, `Mo` — for the Go rolling, weekly, and monthly windows.
- Each row has the label on the left, a full-width proportional bar in the space between, and the percentage right-aligned in one shared width so all three bars stay the same length.
- Color each bar by utilization: green below 75%, yellow from 75% to below 90%, red at 90% or more. A window reported as `limited` uses red regardless of its percentage.
- Show a legend below the three rows, like the existing context legend, with colored squares for `<75%`, `<90%`, and `≥90%`.
- Hide the whole block, including its heading, when the connected location has no OpenCode Go subscription or the limits cannot be read.
- Refresh the limits every 60 seconds and when the displayed session location changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `oc-session-control`: adds a conditional account-level OpenCode Go allowance block above the session overview, with equal-length bars, percent labels, thresholds, and periodic refresh.

## Impact

- `src/dashboard.tsx`: fetch and poll `client.experimental.usage.limits` (falling back to the deprecated `client.usage.limits`), render the new block above the session overview.
- `src/dashboard-components.tsx`: add the labeled full-width meter row component.
- New `src/usage-limits.mjs` (and tests): normalize the Go payload, format percentages, compute fill and colors, and decide visibility.
- `src/theme.mjs`: reuse the existing context-fill green/yellow/red palette entries.
- `README.md`: document the new block.
- `openspec/specs/oc-session-control/spec.md`: gains the corresponding requirement after archiving.
- No new dependencies. Uses the existing OpenCode client API; no new host-event subscription because the API has no usage-limit event.
