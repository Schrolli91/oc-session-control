import assert from "node:assert/strict"
import test from "node:test"
import {
  clampLimitPercent,
  formatLimitPercent,
  goLimitLabels,
  goLimitRows,
  limitBarColor,
} from "./usage-limits.mjs"

const colors = { contextFill: { green: "green", yellow: "yellow", red: "red" } }

const meter = (percent, limited = false) => ({ percent, limited, resetsAt: 1_700_000_000_000 })

const goPayload = () => ({
  rolling: meter(12.4),
  weekly: meter(74.9),
  monthly: meter(100),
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
  assert.deepEqual(goLimitRows(goPayload()), [
    { key: "rolling", label: "5h", percent: 12.4, text: "12.4%", limited: false },
    { key: "weekly", label: "We", percent: 74.9, text: "74.9%", limited: false },
    { key: "monthly", label: "Mo", percent: 100, text: "100%", limited: false },
  ])
})

test("returns no rows when the location has no Go subscription", () => {
  assert.deepEqual(goLimitRows(undefined), [])
  assert.deepEqual(goLimitRows(null), [])
  assert.deepEqual(goLimitRows({}), [])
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
  })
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
  // Ganze Werte zeigen keine Nachkommastelle, Bruchteile genau eine.
  for (const whole of [0, 7, 11, 95, 100]) assert.doesNotMatch(formatLimitPercent(whole), /\./)
  for (const fractional of [12.4, 74.9, 42.15]) assert.match(formatLimitPercent(fractional), /\.\d%$/)
})

test("does not mutate the payload", () => {
  const payload = deepFreeze(goPayload())
  const rows = goLimitRows(payload)
  assert.equal(rows.length, 3)
  assert.deepEqual(payload, {
    rolling: meter(12.4),
    weekly: meter(74.9),
    monthly: meter(100),
  })
})
