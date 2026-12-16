import assert from "node:assert/strict"
import test from "node:test"
import {
  clampLimitPercent,
  formatLimitPercent,
  goLimitLabels,
  goLimitRows,
  goLimitWorkspace,
  goWindowElapsedPercent,
  isGoSubscriptionModel,
  limitBarColor,
  limitMeterRuns,
  resolveUsageLimitsClient,
} from "./usage-limits.mjs"

const colors = { contextFill: { green: "green", yellow: "yellow", red: "red" } }

const HOUR = 3_600_000
const DAY = 24 * HOUR
// Fixed clock so the derived window progress is deterministic.
const NOW = Date.UTC(2026, 1, 15, 12)
const MONTH_RESET = Date.UTC(2026, 2, 1)

const meter = (percent, limited = false, resetsAt = NOW + 3 * HOUR) => ({ percent, limited, resetsAt })

const goPayload = () => ({
  rolling: meter(12.4, false, NOW + 3 * HOUR),
  weekly: meter(74.9, false, NOW + 3.5 * DAY),
  monthly: meter(100, false, MONTH_RESET),
})

function deepFreeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze)
    Object.freeze(value)
  }
  return value
}

test("maps windows to labels in rolling, weekly, monthly order", () => {
  assert.deepEqual(goLimitLabels, { rolling: "5h", weekly: "We", monthly: "Mo" })
  const rows = goLimitRows(goPayload(), NOW)
  assert.deepEqual(rows.map(({ elapsed, ...row }) => row), [
    { key: "rolling", label: "5h", percent: 12.4, text: "12.4%", limited: false },
    { key: "weekly", label: "We", percent: 74.9, text: "74.9%", limited: false },
    { key: "monthly", label: "Mo", percent: 100, text: "100%", limited: false },
  ])
  // Two hours of the five-hour window and half of a week are gone.
  assert.equal(rows[0].elapsed, 40)
  assert.equal(rows[1].elapsed, 50)
  // Feb 15 12:00 is 14.5 of the 28 days ending at the March reset.
  assert.ok(Math.abs(rows[2].elapsed - (14.5 / 28) * 100) < 1e-9)
})

test("returns no rows when the location has no Go subscription", () => {
  assert.deepEqual(goLimitRows(undefined), [])
  assert.deepEqual(goLimitRows(null), [])
  assert.deepEqual(goLimitRows({}), [])
})

test("maps workspace identity and usable usage URL", () => {
  assert.deepEqual(goLimitWorkspace({
    id: "ws_1",
    name: "  Team Workspace  ",
    usageURL: "https://opencode.ai/workspaces/ws_1/usage",
  }), {
    name: "Team Workspace",
    url: "https://opencode.ai/workspaces/ws_1/usage",
  })
  assert.deepEqual(goLimitWorkspace({
    id: "  ws_2  ",
    name: "   ",
    usageURL: "http://localhost:4096/usage",
  }), { name: "ws_2", url: "http://localhost:4096/usage" })
  assert.deepEqual(goLimitWorkspace({
    id: "ws_trimmed",
    usageURL: "  https://opencode.ai/workspaces/ws_trimmed/usage  ",
  }), { name: "ws_trimmed", url: "https://opencode.ai/workspaces/ws_trimmed/usage" })
  assert.deepEqual(goLimitWorkspace({ id: "ws_3" }), { name: "ws_3", url: undefined })
  assert.deepEqual(goLimitWorkspace({ id: "ws_4", usageURL: "relative/usage" }), { name: "ws_4", url: undefined })
  assert.deepEqual(goLimitWorkspace({ id: "ws_5", usageURL: "javascript:alert(1)" }), { name: "ws_5", url: undefined })
  assert.deepEqual(goLimitWorkspace({ id: "ws_6", usageURL: "not a url" }), { name: "ws_6", url: undefined })
  assert.deepEqual(goLimitWorkspace({ id: "ws_7", usageURL: 42 }), { name: "ws_7", url: undefined })
})

test("returns no workspace for missing or malformed data", () => {
  for (const payload of [
    undefined,
    null,
    [],
    "workspace",
    {},
    { name: "   " },
    { id: "   " },
    { name: 42, id: 7 },
  ]) assert.equal(goLimitWorkspace(payload), undefined)
})

test("recognizes only OpenCode Go subscription models", () => {
  assert.equal(isGoSubscriptionModel({ providerID: "opencode-go", id: "model" }), true)
  assert.equal(isGoSubscriptionModel({ providerID: "opencode-go", canonical: "opencode" }), true)
  assert.equal(isGoSubscriptionModel({ providerID: "alias", canonical: "opencode-go" }), true)
  assert.equal(isGoSubscriptionModel(
    { providerID: "alias", id: "model" },
    { providerID: "alias", modelID: "model", canonical: "opencode-go" },
  ), true)
  assert.equal(isGoSubscriptionModel({ providerID: "opencode", id: "model" }), false)
  assert.equal(isGoSubscriptionModel({ providerID: "anthropic", id: "claude" }), false)
  assert.equal(isGoSubscriptionModel({ providerID: "openrouter", canonical: "anthropic" }), false)
  assert.equal(isGoSubscriptionModel(undefined), false)
  assert.equal(isGoSubscriptionModel(null), false)
  assert.equal(isGoSubscriptionModel({}), false)
  assert.equal(isGoSubscriptionModel("opencode-go"), false)
})

test("returns no rows when any meter is malformed", () => {
  const payloads = [
    { rolling: null, weekly: meter(1), monthly: meter(1) },
    { rolling: meter(1), weekly: undefined, monthly: meter(1) },
    { rolling: meter(1), weekly: meter(1) },
    { rolling: "5", weekly: meter(1), monthly: meter(1) },
    { rolling: meter(Number.NaN), weekly: meter(1), monthly: meter(1) },
    { rolling: meter(Number.POSITIVE_INFINITY), weekly: meter(1), monthly: meter(1) },
    { rolling: meter(undefined), weekly: meter(1), monthly: meter(1) },
    { rolling: { percent: 10 }, weekly: meter(1), monthly: meter(1) },
    { rolling: { percent: 10, limited: "yes" }, weekly: meter(1), monthly: meter(1) },
    { rolling: meter(1), weekly: { limited: true }, monthly: meter(1) },
  ]
  for (const payload of payloads) assert.deepEqual(goLimitRows(payload), [])
})

test("resolves the Go limits client from either supported alias", () => {
  const newer = { limits: () => "newer" }
  const legacy = { limits: () => "legacy" }

  assert.strictEqual(resolveUsageLimitsClient({ experimental: { usage: newer }, usage: legacy }), newer)
  assert.strictEqual(resolveUsageLimitsClient({ experimental: { usage: {} }, usage: legacy }), legacy)
  assert.strictEqual(resolveUsageLimitsClient({ usage: legacy }), legacy)
  assert.equal(resolveUsageLimitsClient({ experimental: { usage: {} }, usage: {} }), undefined)
  assert.equal(resolveUsageLimitsClient({ experimental: { usage: { limits: 1 } } }), undefined)
  assert.equal(resolveUsageLimitsClient(undefined), undefined)
  assert.equal(resolveUsageLimitsClient(null), undefined)

  const receiver = { value: 7, limits() { return this.value } }
  assert.equal(resolveUsageLimitsClient({ experimental: { usage: receiver } }).limits(), 7)
})

test("selects the bar color on the utilization thresholds", () => {
  assert.equal(limitBarColor(74.9, false, colors), "green")
  assert.equal(limitBarColor(75, false, colors), "yellow")
  assert.equal(limitBarColor(89.9, false, colors), "yellow")
  assert.equal(limitBarColor(90, false, colors), "red")
  assert.equal(limitBarColor(0, false, colors), "green")
  assert.equal(limitBarColor(100, false, colors), "red")
})

test("forces red for a limited window even below 90 percent", () => {
  assert.equal(limitBarColor(10, true, colors), "red")
  assert.equal(limitBarColor(0, true, colors), "red")
  assert.equal(limitBarColor(10, false, colors), "green")
})

test("clamps percentages into the 0-100 range", () => {
  assert.equal(clampLimitPercent(0), 0)
  assert.equal(clampLimitPercent(100), 100)
  assert.equal(clampLimitPercent(-5), 0)
  assert.equal(clampLimitPercent(140), 100)
  assert.equal(clampLimitPercent(Number.NaN), undefined)
  assert.equal(clampLimitPercent(undefined), undefined)

  const [low, middle, high] = goLimitRows({
    rolling: meter(-5),
    weekly: meter(42.15),
    monthly: meter(140),
  }, NOW)
  assert.equal(low.percent, 0)
  assert.equal(low.text, "0%")
  assert.equal(middle.percent, 42.15)
  assert.equal(high.percent, 100)
  assert.equal(high.text, "100%")
})

test("formats whole percentages without decimals and fractions with one", () => {
  assert.equal(formatLimitPercent(0), "0%")
  assert.equal(formatLimitPercent(7), "7%")
  assert.equal(formatLimitPercent(11), "11%")
  assert.equal(formatLimitPercent(95), "95%")
  assert.equal(formatLimitPercent(100), "100%")
  assert.equal(formatLimitPercent(74.9), "74.9%")
  assert.equal(formatLimitPercent(12.4), "12.4%")
  assert.equal(formatLimitPercent(Number.NaN), "—")
  // Whole values show no decimal; fractions show exactly one.
  for (const whole of [0, 7, 11, 95, 100]) assert.doesNotMatch(formatLimitPercent(whole), /\./)
  for (const fractional of [12.4, 74.9, 42.15]) assert.match(formatLimitPercent(fractional), /\.\d%$/)
})

test("does not mutate the payload", () => {
  const payload = deepFreeze(goPayload())
  const rows = goLimitRows(payload, NOW)
  assert.equal(rows.length, 3)
  assert.deepEqual(payload, {
    rolling: meter(12.4, false, NOW + 3 * HOUR),
    weekly: meter(74.9, false, NOW + 3.5 * DAY),
    monthly: meter(100, false, MONTH_RESET),
  })
})

test("derives the window progress from the reset instant and window length", () => {
  assert.equal(goWindowElapsedPercent("rolling", NOW + 3 * HOUR, NOW), 40)
  assert.equal(goWindowElapsedPercent("rolling", NOW + 5 * HOUR, NOW), 0)
  assert.equal(goWindowElapsedPercent("weekly", NOW + 3.5 * DAY, NOW), 50)
  assert.ok(Math.abs(goWindowElapsedPercent("monthly", MONTH_RESET, NOW) - (14.5 / 28) * 100) < 1e-9)
  // A reset instant already passed pins the progress at the end of the window.
  assert.equal(goWindowElapsedPercent("weekly", NOW - HOUR, NOW), 100)
  assert.equal(goWindowElapsedPercent("rolling", undefined, NOW), undefined)
  assert.equal(goWindowElapsedPercent("weekly", Number.NaN, NOW), undefined)
  assert.equal(goWindowElapsedPercent("rolling", NOW + HOUR, undefined), undefined)
})

test("clamps the monthly start into shorter months", () => {
  // March 31 resets after a 31-day month that starts on February 28 (2026 is no leap year).
  const reset = Date.UTC(2026, 2, 31)
  const now = Date.UTC(2026, 2, 15)
  assert.ok(Math.abs(goWindowElapsedPercent("monthly", reset, now) - (15 / 31) * 100) < 1e-9)
  // The same anchor in a leap year starts on February 29.
  const leapReset = Date.UTC(2028, 2, 31)
  const leapNow = Date.UTC(2028, 2, 15)
  assert.ok(Math.abs(goWindowElapsedPercent("monthly", leapReset, leapNow) - (15 / 31) * 100) < 1e-9)
})

test("keeps a meter row when only the reset instant is unusable", () => {
  const rows = goLimitRows({
    rolling: { percent: 10, limited: false },
    weekly: meter(20, false, NOW + 3.5 * DAY),
    monthly: meter(30, false, MONTH_RESET),
  }, NOW)
  assert.equal(rows.length, 3)
  assert.equal(rows[0].elapsed, undefined)
  assert.equal(rows[1].elapsed, 50)
  assert.ok(Math.abs(rows[2].elapsed - (14.5 / 28) * 100) < 1e-9)
})

test("lays the meter out as fill, marker, and unused cells", () => {
  // Marker in the unused part.
  assert.deepEqual(limitMeterRuns(30, 50, 10), [
    { kind: "fill", width: 3 },
    { kind: "unused", width: 2 },
    { kind: "tick", width: 1 },
    { kind: "unused", width: 4 },
  ])
  // Marker inside the fill.
  assert.deepEqual(limitMeterRuns(80, 20, 10), [
    { kind: "fill", width: 2 },
    { kind: "tick", width: 1 },
    { kind: "fill", width: 5 },
    { kind: "unused", width: 2 },
  ])
  // Marker at either edge.
  assert.deepEqual(limitMeterRuns(30, 0, 10), [
    { kind: "tick", width: 1 },
    { kind: "fill", width: 2 },
    { kind: "unused", width: 7 },
  ])
  assert.deepEqual(limitMeterRuns(30, 100, 10), [
    { kind: "fill", width: 3 },
    { kind: "unused", width: 6 },
    { kind: "tick", width: 1 },
  ])
  // No fill yet.
  assert.deepEqual(limitMeterRuns(0, 50, 10), [
    { kind: "unused", width: 5 },
    { kind: "tick", width: 1 },
    { kind: "unused", width: 4 },
  ])
  // Marker exactly on the fill edge sits right after the last filled cell.
  assert.deepEqual(limitMeterRuns(50, 50, 10), [
    { kind: "fill", width: 5 },
    { kind: "tick", width: 1 },
    { kind: "unused", width: 4 },
  ])
  // An empty, unstarted meter puts its marker on the first cell.
  assert.deepEqual(limitMeterRuns(0, 0, 5), [
    { kind: "tick", width: 1 },
    { kind: "unused", width: 4 },
  ])
})

test("drops the marker without changing the meter length", () => {
  assert.deepEqual(limitMeterRuns(30, undefined, 10), [
    { kind: "fill", width: 3 },
    { kind: "unused", width: 7 },
  ])
  // Below three cells the marker would leave no readable bar.
  assert.deepEqual(limitMeterRuns(30, 50, 2), [{ kind: "fill", width: 1 }, { kind: "unused", width: 1 }])
  assert.deepEqual(limitMeterRuns(30, 50, 1), [{ kind: "unused", width: 1 }])
  assert.equal(limitMeterRuns(30, 50, 0), undefined)
  assert.equal(limitMeterRuns(Number.NaN, 50, 10), undefined)
  assert.equal(limitMeterRuns(30, 50, undefined), undefined)

  for (const [percent, elapsed, width] of [[30, 50, 10], [80, 20, 10], [0, 0, 7], [100, 100, 5], [42.4, 12, 31]]) {
    const runs = limitMeterRuns(percent, elapsed, width)
    assert.equal(runs.reduce((sum, run) => sum + run.width, 0), width)
    assert.ok(runs.every((run) => run.width > 0))
    assert.ok(runs.filter((run) => run.kind === "tick").length <= 1)
  }
})

