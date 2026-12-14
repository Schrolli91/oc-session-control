# Tasks

## 1. MVP slice (until visual sign-off)

- [x] 1.1 `src/usage-limits.mjs`: add the window lengths and the elapsed fraction (5h from first use, 7 days to Monday 00:00 UTC, one UTC calendar month with clamping), plus the cell-run helper, and carry `elapsed` through `goLimitRows(go, now)`; verify `npm run check` passes and spot values are right (2h into 5h = 40%, unused rolling window = 0%, past reset = 100%).
- [x] 1.2 `src/dashboard-components.tsx` and `src/dashboard.tsx`: the Go meter draws fill, one `•` cell in `colors().text.base`, and the dimmed remainder, fed with `Date.now()` from the existing 60s poll; verify `npm run build` succeeds and the sidebar renders through the host fixture without runtime errors.
- [x] 1.3 Present the block for review: one marker per row at the elapsed column, meter ends and row count unchanged, marker legible on fill and remainder, and no marker below three meter cells at width 30; verify the user signs off on the look.

## 2. After sign-off

- [x] 2.1 Add unit tests for the elapsed fraction: 5h in progress, unused rolling window, past reset, mid-week weekly, mid-month monthly, invalid input; verify `node --conditions=browser --experimental-ffi --test "src/**/*.test.mjs"` passes.
- [x] 2.2 Add unit tests for the cell runs: tick at either edge, inside fill, inside remainder, zero fill, widths below three cells, constant total; verify the same command passes.
- [x] 2.3 Extend the Abo render test in `src/dashboard.test.mjs` with one marker per row, its column matching the elapsed fraction, unchanged meter end column, and no extra row; verify the dashboard test passes.
- [x] 2.4 Run the full check chain — `npm run build`, then the test command above, then `npm run check` — and verify all pass.

## Workflow follow-up

- Archive the change after review and sync the delta into `openspec/specs/oc-session-control/spec.md`.
