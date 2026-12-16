// Account-level OpenCode Go allowance: label mapping, clamping, formatting,
// color selection, window time progress, and the meter's cell layout live here
// so the dashboard component stays render-only.

import { usageBarWidths } from "./usage.mjs"

export const goLimitLabels = { rolling: "5h", weekly: "We", monthly: "Mo" }

export const goLimitWindowOrder = ["rolling", "weekly", "monthly"]

// The host exposes the current usage alias and the deprecated one; the first
// object with a callable `limits` wins so the dashboard keeps its receiver.
export function resolveUsageLimitsClient(client) {
  for (const candidate of [client?.experimental?.usage, client?.usage]) {
    if (candidate && typeof candidate.limits === "function") return candidate
  }
  return undefined
}

const goWindowLengths = {
  rolling: 5 * 60 * 60_000,
  weekly: 7 * 24 * 60 * 60_000,
}

// The API reports only when a window resets. The monthly window follows the
// billing cycle, so its start is the same day of the previous month; shorter
// months clamp that day (the 31st becomes the 28th/29th/30th).
function monthStart(timestamp) {
  const date = new Date(timestamp)
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() - 1)
  const monthEnd = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0))
  date.setUTCDate(Math.min(day, monthEnd.getUTCDate()))
  return date.getTime()
}

export function clampLimitPercent(percent) {
  if (!Number.isFinite(percent)) return undefined
  return Math.min(100, Math.max(0, percent))
}

export function formatLimitPercent(percent) {
  const clamped = clampLimitPercent(percent)
  if (clamped === undefined) return "—"
  // Whole percentages without a decimal ("11%"), fractions with one ("74.9%").
  return `${Number.isInteger(clamped) ? clamped : clamped.toFixed(1)}%`
}

export function limitBarColor(percent, limited, colors) {
  if (limited === true || percent >= 90) return colors.contextFill.red
  if (percent >= 75) return colors.contextFill.yellow
  return colors.contextFill.green
}

// How far the window itself has progressed, 0–100. An unused rolling window
// resets five hours from now, so it reports 0; a reset instant already passed
// reports 100 until the next poll brings a fresh one.
export function goWindowElapsedPercent(key, resetsAt, now) {
  if (!Number.isFinite(resetsAt) || !Number.isFinite(now)) return undefined
  const start = key === "monthly" ? monthStart(resetsAt) : resetsAt - goWindowLengths[key]
  const length = resetsAt - start
  if (!Number.isFinite(start) || !Number.isFinite(length) || length <= 0) return undefined
  return clampLimitPercent(((now - start) / length) * 100)
}

function compactRuns(runs) {
  return runs.filter((run) => run.width > 0)
}

// One marker cell replaces a fill or unused cell, so the runs always fill exactly
// `width` cells and the meter keeps its length. Below three cells a marker would
// leave no readable bar, so it is dropped.
export function limitMeterRuns(percent, elapsedPercent, width) {
  if (!Number.isSafeInteger(width) || width <= 0) return undefined
  const widths = usageBarWidths([clampLimitPercent(percent), 100 - clampLimitPercent(percent)], width)
  if (!widths) return undefined
  const fill = widths[0]
  const elapsed = clampLimitPercent(elapsedPercent)
  if (elapsed === undefined || width < 3) {
    return compactRuns([
      { kind: "fill", width: fill },
      { kind: "unused", width: width - fill },
    ])
  }
  const tick = Math.min(width - 1, Math.round(((width - 1) * elapsed) / 100))
  if (tick < fill) {
    return compactRuns([
      { kind: "fill", width: tick },
      { kind: "tick", width: 1 },
      { kind: "fill", width: fill - tick - 1 },
      { kind: "unused", width: width - fill },
    ])
  }
  return compactRuns([
    { kind: "fill", width: fill },
    { kind: "unused", width: tick - fill },
    { kind: "tick", width: 1 },
    { kind: "unused", width: width - tick - 1 },
  ])
}

function limitRow(key, meter, now) {
  if (!meter || typeof meter !== "object") return undefined
  const percent = clampLimitPercent(meter.percent)
  if (percent === undefined || typeof meter.limited !== "boolean") return undefined
  return {
    key,
    label: goLimitLabels[key],
    percent,
    text: formatLimitPercent(percent),
    limited: meter.limited,
    elapsed: goWindowElapsedPercent(key, meter.resetsAt, now),
  }
}

// An incomplete or malformed payload is treated like a missing subscription:
// no rows instead of invented or partial values. A missing reset instant only
// drops the progress marker, because the percentage is still trustworthy.
export function goLimitRows(go, now = Date.now()) {
  if (!go || typeof go !== "object") return []
  const rows = []
  for (const key of goLimitWindowOrder) {
    const row = limitRow(key, go[key], now)
    if (!row) return []
    rows.push(row)
  }
  return rows
}

function validUsageURL(value) {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return trimmed
  } catch {}
  return undefined
}

// The workspace line has a display name (falling back to the workspace id) and
// an optional usage page. Non-http(s) or unparseable URLs stay unlinked.
export function goLimitWorkspace(workspace) {
  if (!workspace || typeof workspace !== "object" || Array.isArray(workspace)) return undefined
  const trimmedName = typeof workspace.name === "string" ? workspace.name.trim() : ""
  const trimmedID = typeof workspace.id === "string" ? workspace.id.trim() : ""
  const name = trimmedName || trimmedID
  if (!name) return undefined
  return { name, url: validUsageURL(workspace.usageURL) }
}

// OpenCode Go subscription models are the `opencode-go` provider. A host alias
// can expose the canonical provider id on the model ref or model info instead.
export function isGoSubscriptionModel(modelRef, modelInfo) {
  return [modelRef, modelInfo].some((entry) =>
    entry?.providerID === "opencode-go" || entry?.canonical === "opencode-go",
  )
}
