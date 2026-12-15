# Design

## Context

See `proposal.md`. The dashboard is a Solid component (`src/dashboard.tsx`) rendered into the `sidebar.content` slot by `src/tui.tsx`. It already receives the full OpenCode plugin context, including `client`, and renders fixed sections top-down. Meter rows exist in two shapes: `TokenUsageBar` fills its own width from proportional segments, and `UsageStat` is a label/value row.

The host exposes the account data through the OpenCode client:

- `context.client.experimental.usage.limits({ location: { directory } })` returns `{ location, data }`. The deprecated top-level alias `client.usage.limits` remains as a fallback.
- `data` is `null` or `UsageLimitsInfo`; `data.go` exists only for a location with an OpenCode Go subscription.
- `data.go` contains `rolling`, `weekly`, and `monthly` meters with `percent`, `limited`, and `resetsAt`.
- There is no usage-limit event in the host event list, so updates require polling.

The OpenCode Go subscription is workspace-level, while sessions can live in worktrees. The request accepts only a directory, so the displayed session's `location.directory` selects the workspace.

## Goals / Non-Goals

**Goals:**
- Conditional, account-level Go allowance block above the existing session overview.
- Stable three-row layout with equal meter lengths and a shared, right-aligned percentage column.
- Clear utilization colors and a 60-second refresh without flicker.

**Non-Goals:**
- Console spend budgets (`data.budgets`), reset countdowns, usage URLs, and click actions.
- A new host event, caching across TUI restarts, or a configurable refresh interval.
- Changing any existing session-cost, token, cache, or agent behavior.

## Decisions

### Read limits through the client, not the data store
The plugin's typed `Data` surface does not expose location usage limits, but `Context.client` is a full `OpenCodeClient` with `experimental.usage.limits`. A direct client call keeps the change local to the dashboard and avoids relying on an untyped host store. The top-level `usage.limits` is a deprecated alias of the same endpoint and is scheduled for removal, so the dashboard reads `experimental.usage` first and falls back to the alias for older hosts.

Alternative: call `context.data.location.usage` if present at runtime. Rejected because it is absent from the plugin `Data` type and would require casts for no benefit.

### Poll per displayed location, keep the last good value on errors
A `createEffect` keyed by `location.directory` runs an immediate fetch and then a 60-second `setInterval`. Each successful response replaces the stored Go payload; a successful response without `data.go` clears it. A rejected fetch leaves the last good payload untouched, so a transient network failure does not erase the block. The effect's cleanup clears the timer when the location changes and when the dashboard is disposed. Stale responses are discarded by comparing the directory captured at request time with the current one.

Alternative: poll only on session updates. Rejected because idle sessions would show stale allowance for arbitrarily long.

### Normalize in a pure module
`src/usage-limits.mjs` owns label mapping (`rolling` → `5h`, `weekly` → `We`, `monthly` → `Mo`), percentage clamping and formatting, color selection, and payload-to-rows conversion. The component only renders. This matches the repo's existing split between derived values (`usage.mjs`, `agents.mjs`) and TSX components, and makes threshold behavior testable without FFI.

The block is shown only when all three meters are present and finite. A malformed payload is treated like a missing subscription and hides the block instead of rendering partial or invented values.

### Fixed columns around a flexible meter
Each row is a single flex row: a 2-cell label (`5h`, `We`, `Mo`), a one-cell gap, a meter with `flexGrow` in the middle, a one-cell gap, and a percentage column shared by all three rows. The shared width is the widest formatted value across the three rows, at most 6 cells (`100.0%` when a fractional value rounds up). `formatLimitPercent` shows whole numbers without a fractional part and one decimal place otherwise; the dashboard pads each value to the shared width, so the percentage needs no text-alignment support, all meters get identical width, and they grow when whole-number values free a cell. The meter reuses `TokenUsageBar`'s proportional segment behavior with `[clampedPercent, 100 - clampedPercent]`; the unused segment uses the same dimmed faint color as the context meter.

Below the three rows, reuse `BarLegend` with green `<75%`, yellow `<90%`, and red `≥90%` items, matching the context legend's colored-square style. Indent the legend by the 2-cell label plus 1-cell gap so its squares start at the same column as the meters.

The block sits after the optional update notice and before the “Session Overview” divider: a left-aligned “OpenCode Abo” heading, three rows, the legend, then a blank line. The heading reuses `CollapsibleHeader` and starts expanded; collapsing hides the rows, legend, and trailing blank line while keeping the heading visible, matching the other sidebar sections.

### Color thresholds
`limitBarColor(percent, limited, colors)` returns the existing `contextFill.red` when `limited` is true or `percent >= 90`, `contextFill.yellow` when `percent >= 75`, and `contextFill.green` otherwise. Reusing the existing palette keeps dark/light behavior and the theme requirement unchanged.

## Risks / Trade-offs

- **A request every 60 seconds per open TUI** → Small JSON request and only while a session sidebar is mounted; the timer is cleared on disposal. Users can close the TUI as before.
- **Narrow sidebars** → Label, both gaps, and the percentage reserve at most 10 cells; the meter can collapse to zero width, but the row remains valid and no truncation logic is needed.
- **Workspace-level data under a worktree session** → Using the session directory maps to the same workspace; moving to a session from another workspace triggers a refetch.
- **API shape drift** → Normalization rejects missing or non-finite meters and hides the block rather than misrendering. The used fields are schema-backed by `UsageLimitsInfo`.
- **`limited` with a low percent** → Red is forced so a refusing window is not mistaken for a healthy one; the numeric percent still shows the reported value.

## Migration Plan

Additive UI change with no data or config migration. Rollback is removing the block and its polling effect; no host state is modified.
