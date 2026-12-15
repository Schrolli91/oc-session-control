# Proposal

## Why

When the sidebar content is taller than the visible sidebar, OpenCode shows an overlaid vertical scrollbar in the rightmost column of the scroll viewport. The dashboard fills the column directly beside it, so the scrollbar touches right-aligned values, full-width bars, and section dividers and visually covers part of the sidebar content. The host reserves exactly one column for the bar but no gap between the bar and plugin content.

## What Changes

- Give the dashboard content a permanent one-column right gutter inside its root box.
- Keep the gutter stable whether or not the sidebar scrollbar is visible, so right-aligned values and full-width bars never end in the scrollbar column and text never shifts when the bar toggles.
- Leave the host sidebar, the slot registration, and all section layout otherwise unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `oc-session-control`: adds a requirement that sidebar content keeps a blank gutter before the host scrollbar.

## Impact

- `src/dashboard.tsx`: add right padding to the dashboard root box.
- `src/dashboard.test.mjs`: render the dashboard inside a host-like scroll viewport and assert that the scrollbar column stays free of content and that one blank cell separates content from the bar.
- `README.md`: no user-facing feature change; no update required.
- No new dependencies and no changes to the OpenCode host or its plugin API.
