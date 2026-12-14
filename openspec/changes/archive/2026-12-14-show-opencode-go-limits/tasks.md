# Tasks

## 1. Go allowance model

- [x] 1.1 Implement `src/usage-limits.mjs` with `rolling`→`5h`, `weekly`→`We`, `monthly`→`Mo` mapping, finite 0–100 percent clamping, `formatLimitPercent` (no fraction for whole numbers, one decimal otherwise, unpadded), `limitBarColor` (green `<75`, yellow `75–<90`, red `>=90` or `limited`), and `goLimitRows` that returns no rows when `go` is missing or any meter is malformed; add `src/usage-limits.test.mjs` covering ordering, no-subscription, malformed payload, `74.9/75/89.9/90`, `limited`, and `0/100` clamping. Verify `node --test src/usage-limits.test.mjs` passes.
- [x] 1.2 Add a `LimitMeterRow` component to `src/dashboard-components.tsx` that renders a fixed 2-cell label, a `TokenUsageBar`-based meter with `flexGrow` between one-cell gaps, and the percentage on the right padded to the shared column width; reuse the dimmed faint color for the unused segment. Verify `npm run check` passes with the new export.

## 2. Dashboard integration

- [x] 2.1 In `src/dashboard.tsx`, add a `createEffect` keyed by the displayed session location directory that calls `context.client.experimental.usage.limits({ location: { directory } })` (falling back to the deprecated `context.client.usage.limits` alias) immediately and every 60 seconds, clears the timer on cleanup/location change, discards stale responses, keeps the last good payload on rejection, and clears the payload on a successful response without `data.go`. Verify `npm run check` passes.
- [x] 2.2 Render the block after the optional update notice and before the “Session Overview” divider: collapsible, default-expanded “OpenCode Abo” heading, the three `LimitMeterRow`s, a `BarLegend` below them with green `<75%`, yellow `<90%`, and red `≥90%`, indented to the meter column, and one blank line, all only when `goLimitRows` yields rows. Verify `npm run build` succeeds and the dashboard still renders for sessions without a subscription.
- [x] 2.3 Extend `src/dashboard.test.mjs` with a fake `context.client` returning Go limits and assert the block appears above “Session usage” with `5h`, `We`, `Mo`, and the `<75%`/`<90%`/`≥90%` legend; add a no-`go` case asserting the heading, rows, and legend are absent while “Session usage” remains; add a collapse case asserting the heading stays while rows and legend hide and return on a second click. Verify with `npm run build` then `node --conditions=browser --experimental-ffi --test src/dashboard.test.mjs`.
- [x] 2.4 Add the conditional OpenCode Go allowance block to the README feature list in the style of the other bullets, naming the function and its visibility condition. Verify the README bullet matches the other entries' level of detail.

## 3. Integration checks

- [x] 3.1 Run the repository checks in order: `npm run build`, `node --conditions=browser --experimental-ffi --test "src/**/*.test.mjs"`, `npm run check`; all must pass.

## Workflow follow-up

- Archive the change after review so the added requirements land in `openspec/specs/oc-session-control/spec.md`.
