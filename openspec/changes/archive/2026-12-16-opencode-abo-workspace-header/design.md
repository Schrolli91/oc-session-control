# Design

## Context

See `proposal.md` for motivation and the delta spec for required behavior.

Current state:

- `src/dashboard.tsx` renders the block only when `goLimitMeterRows().length > 0` (all three windows valid), and `goLimitsCollapsed` starts `false`. The limits poll stores only `response.data.go`.
- `src/usage-limits.mjs` maps the payload to rows and owns all payload validation and formatting; it never exposes `workspace`.
- `src/tui.tsx` already opens external URLs through the `open` dependency (`openReleases`), so the workspace link can reuse that pattern.
- The host exposes the selected model on the session record (`context.data.session.get(id)?.model`, fallback to the last assistant message's model in `buildDashboardRows`). The main row already carries that `modelRef` and `modelInfo`.
- Verified against the local host: `/api/provider` reports `opencode-go` as "OpenCode Go" and `opencode` as "OpenCode API" (free/credit); Go models live under `opencode-go`. The usage payload carries `workspace: { id, name?, usageURL }`.

## Goals / Non-Goals

**Goals:**

- Subscription-gated block whose expanded state is driven by the selected model.
- Workspace name link as the first line of the expanded block.
- Keep existing meter, legend, polling, location, visibility, and error behavior unchanged.

**Non-Goals:**

- Rendering `budgets` (the payload's dollar budgets) — separate capability, empty for Go-only workspaces.
- Changing how the limits are fetched or polled.
- Navigating with the keyboard; the dashboard stays mouse-only.

## Decisions

### Detect the subscription model by provider id

A model counts as an OpenCode subscription model when its `providerID` is `opencode-go`. Check the model's `canonical` field as a fallback so a host alias still resolves. `opencode` (free/credit models) and third-party providers do not count, because they do not consume the Go allowance.

Alternative: match any provider whose name contains "OpenCode" — rejected, it would expand the block for free models that never touch the allowance.

### One signal for the auto state, one for manual overrides

Introduce a `goModelSelected` memo from the main row's `modelRef`/`modelInfo`. A `createEffect` tracking the selected model identity sets `goLimitsCollapsed` to `!goModelSelected()`, so the automatic state applies on first render and again whenever the selected model changes, including switches between two models of the same kind. The existing click handler keeps flipping the same signal, so a manual toggle survives re-renders and is overridden only by the next model change.

Alternative: derive the collapsed state purely from the model and ignore clicks — rejected, the heading must stay collapsible (existing requirement).

### Store the full limits payload, derive rows and workspace separately

Keep one signal for `response.data` instead of `data.go`. `goLimitRows(data.go)` and a new `goLimitWorkspace(data.workspace)` derive display values. This keeps the location-change reset (set `undefined` before loading) and the last-known-values-on-error behavior intact, and leaves validation in `usage-limits.mjs` where the rest of the payload handling and tests live.

`goLimitWorkspace` returns `undefined` unless the workspace object is usable, otherwise `{ name, url }`:

- `name` = trimmed `workspace.name` when non-empty, else `workspace.id`.
- `url` = `usageURL` only when it parses as an absolute `http:`/`https:` URL; otherwise `undefined`.

### Workspace row component

Add `WorkspaceRow` to `dashboard-components.tsx`, rendered directly under the heading:

- Row layout: `Workspace:` at the left, name at the right edge (`justifyContent="space-between"`).
- The name is measured against the remaining width and truncated like other sidebar labels, so narrow sidebars keep the label visible.
- Underline attribute and a `clickOnRelease` handler only when a usable URL exists; the handler calls a new `openUsageURL` prop and stops propagation so it cannot toggle the header. `tui.tsx` provides it with `open(url).catch(() => {})`, mirroring `openReleases`.

Alternative: put the link in the heading summary — rejected, the requirement places it on the first line inside the block.

### Keep the block gated on a complete payload

The block only renders when `goLimitRows` returns all three windows; a missing or partial Go payload hides the whole block without inventing percentages. Inside the visible block, the workspace line renders first while expanded when workspace data exists.

## Risks / Trade-offs

- [Provider renamed or aliased by the host] → centralized `isGoSubscriptionModel` helper checks `providerID` and `canonical`; a rename needs one constant update.
- [Manual toggle surprises users when the model changes] → the spec makes the reset explicit; the automatic state is the predictable default.
- [Visibility without a subscription] → the block stays hidden whenever no complete Go allowance is reported, even when a Go model is selected.
- [Long workspace names in a narrow sidebar] → name truncation keeps the label visible; the full name remains available on the workspace page after the click.

## Migration Plan

No data migration. Rollback is reverting the plugin version; the limits payload is read-only.

## Open Questions

None.
