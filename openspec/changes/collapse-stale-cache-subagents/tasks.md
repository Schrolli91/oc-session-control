# Tasks

## 1. Cache visibility and timer rules

- [x] 1.1 Add a five-minute cache visibility rule to `src/dashboard-timers.mjs` (for example `cacheAgentVisible(isMain, timestamp, now, collapsed)`) that returns true for the main agent, true when expanded, and otherwise true only for a finite timestamp younger than five minutes.
- [x] 1.2 Change `cacheTtlTimerEligible` to depend only on a usable call timestamp (ignore the collapsed state) and update the expectations in `src/session-tracker.test.mjs`; verify with `node --conditions=browser --experimental-ffi --test src/session-tracker.test.mjs`.
- [x] 1.3 Cover the visibility rule in `src/session-tracker.test.mjs`: main always visible, fresh subagent visible while collapsed, subagent at exactly five minutes and timestamp-less subagent hidden while collapsed, everything visible when expanded; verify the test passes.

## 2. Dashboard rendering

- [x] 2.1 Change the Cache signal in `src/dashboard.tsx` to start collapsed (`createSignal(true)`) and derive the displayed cache rows from the visibility rule, keeping the main agent row always and applying the five-minute rule to subagent rows only while collapsed.
- [x] 2.2 Feed the TTL timer eligibility from the timestamps of the currently displayed rows (or the same visibility computation) so the timer keeps running while collapsed and stops when no displayed row has a usable timestamp.
- [x] 2.3 Update `src/dashboard.test.mjs` for the collapsed default: the existing subagent test still shows fresh subagents, the unavailable-age test expands Cache by clicking the `▸ Cache` heading before asserting the untimed row, and add assertions that a stale or timestamp-less subagent is hidden by default and appears after expanding; verify with `npm run build` followed by `node --conditions=browser --experimental-ffi --test src/dashboard.test.mjs`.
- [x] 2.4 Extend the live-age render test so a shown collapsed row keeps advancing the timer; verify the same dashboard test command.

## 3. Documentation and full checks

- [x] 3.1 Update `README.md` to state that the Cache section starts collapsed, always shows the main agent, shows subagents with a cache hit younger than five minutes, and reveals all subagents when expanded.
- [x] 3.2 Run `npm run build`, then `node --conditions=browser --experimental-ffi --test "src/**/*.test.mjs"`, then `npm run check`, and verify all pass.
