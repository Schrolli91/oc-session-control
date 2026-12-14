# Design

## Context

See proposal.md for the motivation. OpenCode's sidebar mounts plugin content in a vertically scrolling viewport whose scrollbar is an absolutely positioned, one-cell-wide overlay at the right edge. The host wraps `sidebar.content` in a box with `paddingRight={1}`, which reserves exactly the scrollbar's column but no gap beside it. The dashboard's root box fills the remaining content width, so right-aligned values and full-width bars reach the column next to the bar. A local render with the host's sidebar structure (40 columns, overflowing content) shows the bar in the last column and dashboard text in the column directly before it.

## Goals / Non-Goals

**Goals:**
- Keep dashboard content at least one blank cell away from the host scrollbar at every sidebar width.
- Keep the layout stable when the scrollbar appears or disappears.

**Non-Goals:**
- Changing the host sidebar, scroll behavior, or slot API.
- Hiding the scrollbar or making the sidebar scroll differently.
- Detecting whether the scrollbar is currently visible.

## Decisions

- Reserve the gutter unconditionally on the dashboard root box instead of only while the bar is shown. The slot input exposes only `sessionID`, and the host publishes no scrollbar or overflow state. Detecting it would mean walking undocumented renderable ancestors or reading OpenTUI internals, which breaks when the host restructures the sidebar. One permanent column costs little and removes layout shifts when the bar toggles.
- Put the padding on the root box rather than on each row. Every section, divider, bar, and right-aligned value already derives its width from the root, so one property keeps the whole tree clear. Per-row padding would be easy to miss when adding sections.
- Apply the gutter at all widths. Narrow sidebars lose one cell of label space but stay consistent, and truncation already adapts to the measured width.

## Risks / Trade-offs

- [One column is always lost, even without a scrollbar] → Acceptable: the sidebar's host padding already reserves space at the right edge, and the lost column only shortens labels by one cell.
- [The host could later render a wider scrollbar] → The gutter is independent of the host layout; if a wider bar appears, the gutter can be widened in the same place without touching rows.
