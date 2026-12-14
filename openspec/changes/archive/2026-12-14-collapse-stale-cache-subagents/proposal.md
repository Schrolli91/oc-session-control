# Proposal

## Why

The sidebar's Cache section shows the latest hit statistics for the main session and every known subagent, expanded by default. In long-running families that list grows until the cache breakdown pushes the main agent and its skills out of view. Most subagent cache rows are only interesting while their cache is still warm, so the default view should favor the active ones and keep old ones one click away.

## What Changes

- The Cache section starts collapsed.
- In the collapsed state the main agent's cache block is always shown; a subagent's block is shown only while that subagent's latest cache hit (its latest assistant call timestamp) is younger than five minutes. Older or timestamp-less subagent blocks are hidden.
- Expanding the section still reveals every subagent block, including stale and timestamp-less ones; collapsing again applies the five-minute filter.
- The live "Last Hit" age indicator keeps running while collapsed, so a subagent block disappears when its age crosses five minutes, and newly active subagents appear without a manual refresh.
- The cache TTL timer now depends only on whether a visible row has a usable call timestamp, not on whether the section is expanded.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `oc-session-control`: the Cache section starts collapsed, hides subagent cache blocks whose latest hit is five minutes old or older, always keeps the main agent block, and keeps the TTL display live in both states.

## Impact

- `src/dashboard.tsx`: start the cache section collapsed, filter collapsed subagent rows, and base timer eligibility on visible rows.
- `src/dashboard-timers.mjs`: replace the collapse-based TTL timer gate with a timestamp-only gate.
- `src/session-tracker.test.mjs`: update timer eligibility expectations and cover the five-minute visibility rule.
- `src/dashboard.test.mjs`: rendering tests now exercise the collapsed default, expanding to reveal stale subagents, and live hiding at the five-minute boundary.
- `README.md`: describe the collapsed-by-default cache section and the five-minute rule.
- `openspec/specs/oc-session-control/spec.md`: gains the updated Cache requirements after archiving.
- No new dependencies.
