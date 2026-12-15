# Design

## Context

See `proposal.md` — Why. The current state that shapes the approach:

- `goLimitRows` in `src/usage-limits.mjs` already normalizes `go.rolling`, `go.weekly`, and `go.monthly` into rows with `percent`, `text`, and `limited`, and drops the whole block when any meter is incomplete.
- `LimitMeterRow` renders a two-segment `TokenUsageBar` (`[percent, 100 - percent]`). `TokenUsageBar` measures its own width via `onSizeChange` and allocates cell widths with `usageBarWidths`.
- The host sends `resetsAt` as epoch milliseconds for every meter (`UsageLimits.Meter` in `@opencode/schema`), but the dashboard never reads it. The OpenCode Go documentation defines the windows: the 5-hour window starts with the first use, the weekly window resets Monday 00:00 UTC, and the monthly window follows the billing cycle.
- The block refreshes through a 60-second poll. The 1-second `now` signal only ticks while a cache TTL is fresh, so it is not a reliable clock for this block.

## Goals / Non-Goals

**Goals:**
- One extra glyph per meter row, positioned by elapsed window time, with no additional rows or width.
- Deterministic, unit-testable derivation of the elapsed fraction and of the cell layout, independent of the renderer.
- Graceful degradation to today's meter when progress cannot be derived.

**Non-Goals:**
- A legend entry, reset countdown, or exact elapsed percentage.
- Any new host request, event, or timer.
- Changing the used/unused fill, the percentage formatting, or the color thresholds.

## Decisions

### Derive the window start from `resetsAt` and the documented window length
The API reports only the reset instant, so the start is computed as `resetsAt - length` with lengths per window:

| Window | Length | Start |
| --- | --- | --- |
| `rolling` | 18,000,000 ms | Reset minus five hours (anchored at the first use, so an unused window reports a reset five hours from now) |
| `weekly` | 604,800,000 ms | Reset minus seven days (Mondays 00:00 UTC) |
| `monthly` | one calendar month | Reset minus one month in UTC, with day clamping |

The monthly start uses date arithmetic (`setUTCMonth(month - 1)` on the reset instant) rather than a fixed 30 days, because the billing cycle is a calendar month. Clamping keeps anchors like the 31st valid in shorter months. With a first-of-month reset the derived start is exact; a month-end anchor that a shorter month clamps can shift the start by up to three days — roughly three cells of a 32-cell meter — so the marker is approximate only in that edge case.

Alternative: show only a countdown until reset. Rejected because it does not answer how far the window has progressed and still needs the same length assumptions.

Alternative: assume 30 days for monthly. Rejected because it drifts by a day every other month for no simplicity gain.

`elapsedPercent` clamps to 0–100: an unused rolling window lands at 0, and a stale payload whose reset already passed lands at 100 until the next poll.

### Keep `resetsAt` optional for rendering
Rows keep `percent` and `limited` as the required fields, as today, so a malformed meter still hides the block. `resetsAt` becomes an optional input: when it is missing or not finite, the row renders without a marker instead of hiding the whole block. This matches the spec's "omit the marker" requirement and avoids losing useful data over one missing field.

### Compute the cell layout in a pure function
A new pure helper in `src/usage-limits.mjs` turns `(percent, elapsedPercent, width)` into ordered runs of `fill`, `tick`, and `unused` cells that always sum to `width`:

```
fillWidth  = usageBarWidths([percent, 100 - percent], width)[0]   // keeps today's fill
tickIndex  = round((width - 1) * elapsedPercent / 100)
width < 3 or elapsedPercent undefined -> no tick run
```

The tick replaces exactly one cell, so the fill and unused widths shrink by that cell and the total stays constant. Keeping this arithmetic out of the component lets every edge case (tick at either edge, tick inside the fill, zero fill) be tested without FFI and keeps hand-computed expectations in the render test simple.

Alternative: append a third `TokenUsageBar` segment for the marker. Rejected because `TokenUsageBar` allocates segments proportionally and cannot place a fixed one-cell glyph at an exact index without changing its shared behavior for the context and session bars.

### Own component for the Go meter
`LimitMeterRow` renders a dedicated `LimitMeter` that measures its width and draws the runs, instead of overloading `TokenUsageBar` with a marker mode. The other bars stay untouched, and the Go meter keeps its own glyphs and colors.

The marker uses `•` (bullet) in `colors().text.base`, with no dim attribute: it must stay visible against the green, yellow, and red fills and against the dimmed faint remainder. A taller glyph like `│` reads as a bar above the thin `━` line, so the low bullet keeps the meter's proportions. Reusing the meter color would hide the marker exactly when it crosses the fill edge.

### Take the time when the rows are built
`goLimitRows(go, now)` receives `Date.now()` from the dashboard memo that already depends on the polled payload. The marker therefore re-renders with each 60-second poll without a new timer. One cell is worth about 9 minutes of a five-hour window and several hours of a week, so minute-level updates are finer than the display can show; the 1-second cache timer would only add renders.

Alternative: reuse the `now` signal. Rejected because it only ticks while a cache TTL is fresh, which would freeze the marker on idle sessions.

## Risks / Trade-offs

- **Monthly start is approximated** → Derive it as the previous calendar month. A first-of-month reset is exact; a month-end anchor that a shorter month clamps can be off by up to three days, so the marker is approximate in that edge case.
- **Clock skew between local time and server reset instants** → Clamp elapsed to 0–100, so a skewed clock pins the marker to an edge instead of drawing outside the meter.
- **Idle rolling window pins the marker at the left edge** → Correct: the 5-hour window has not started. The fill also stays low, so the pairing stays truthful.
- **Stale payload around a reset** → The marker sits at the right edge until the next 60-second poll refreshes `resetsAt`.
- **Narrow sidebar** → Below three cells the marker is dropped; the fill still renders, and the row keeps its existing minimum width behavior.

## Migration Plan

Additive rendering change with no data or config migration. Rollback removes the marker from the row and the derivation helper; stored values and host calls are unaffected.
