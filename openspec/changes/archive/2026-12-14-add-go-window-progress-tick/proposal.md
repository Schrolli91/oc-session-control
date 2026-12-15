# Proposal

## Why

The “OpenCode Abo” block shows how much allowance each window has consumed, but not how much of the window's time has passed. Without that reference, a reader cannot tell whether 75% used is comfortable or already burning faster than the window runs. The host already returns `resetsAt` for every meter; the dashboard discards it.

## What Changes

- Each Go allowance meter shows a small dot inside the bar at the position matching the fraction of its window that has elapsed.
- The tick consumes no extra rows, keeps the existing equal meter lengths and percentage column, and does not change the used/unused fill.
- Window progress is derived from `resetsAt` plus each window's known length: 5 hours from the first use of the rolling window, seven days for the weekly window (Mondays 00:00 UTC), and the previous billing-cycle month for the monthly window (approximated as one calendar month, since the API does not report the window start).
- Unreadable or implausible values (missing `resetsAt`, elapsed beyond the window, meters narrower than three cells) degrade to today's meter with no tick.

Out of scope: a legend entry for the tick, reset countdowns, exact elapsed percentages, and any per-window text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `oc-session-control`: the Go allowance meters gain a visible window-progress marker, so the requirement that describes meter fill and color now also describes where the elapsed-time tick sits and which markers must be omitted.

## Impact

- `src/usage-limits.mjs`: carry `resetsAt` in the meter rows and derive the elapsed fraction plus the meter's cell runs.
- `src/dashboard-components.tsx`: `LimitMeterRow` renders fill, tick, and remainder from those runs.
- `src/dashboard.tsx`: pass the current time into the meter rows.
- `src/usage-limits.test.mjs` and `src/dashboard.test.mjs`: unit coverage for the derivation and a render assertion for the tick.
- No new API call, timer, dependency, or host event; the 60-second poll remains the only refresh for this block.
- `README.md` keeps describing the same feature and needs no change.
