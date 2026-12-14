# Tasks

## 1. Reserve the right gutter

- [x] 1.1 Add a one-cell right padding to the dashboard root box in `src/dashboard.tsx` and verify `npm run build` succeeds.
- [x] 1.2 Extend `src/dashboard.test.mjs` with a host-equivalent sidebar harness (scrollbox with an absolute one-column vertical scrollbar, inner content box with `paddingRight={1}`, fixed short height) and verify the captured frame keeps every dashboard row out of the scrollbar column and leaves the cell before it blank; run with `node --conditions=browser --experimental-ffi --test "src/**/*.test.mjs"`.
- [x] 1.3 Verify that a narrow sidebar still truncates labels before the gutter by asserting the existing truncation tests pass and the new harness leaves the scrollbar column blank at the default sidebar width.
- [x] 1.4 Run `npm run check` and confirm no type errors.

## Workflow follow-up

- Archive the change after review and after the spec delta is synced.
