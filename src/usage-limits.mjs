// Account-level OpenCode Go allowance: label mapping, clamping, formatting, and
// color selection live here so the dashboard component stays render-only.

export const goLimitLabels = { rolling: "5h", weekly: "We", monthly: "Mo" }

export const goLimitWindowOrder = ["rolling", "weekly", "monthly"]

export function clampLimitPercent(percent) {
  if (!Number.isFinite(percent)) return undefined
  return Math.min(100, Math.max(0, percent))
}

export function formatLimitPercent(percent) {
  const clamped = clampLimitPercent(percent)
  if (clamped === undefined) return "—"
  // Ganze Prozente ohne Nachkommastelle ("11%"), Bruchteile mit einer ("74.9%").
  return `${Number.isInteger(clamped) ? clamped : clamped.toFixed(1)}%`
}

export function limitBarColor(percent, limited, colors) {
  if (limited === true || percent >= 90) return colors.contextFill.red
  if (percent >= 75) return colors.contextFill.yellow
  return colors.contextFill.green
}

function limitRow(key, meter) {
  if (!meter || typeof meter !== "object") return undefined
  const percent = clampLimitPercent(meter.percent)
  if (percent === undefined || typeof meter.limited !== "boolean") return undefined
  return {
    key,
    label: goLimitLabels[key],
    percent,
    text: formatLimitPercent(percent),
    limited: meter.limited,
  }
}

// Ein unvollstaendiger oder fehlerhafter Payload wird wie ein fehlendes Abo
// behandelt: keine Zeilen statt erfundener oder halber Werte.
export function goLimitRows(go) {
  if (!go || typeof go !== "object") return []
  const rows = []
  for (const key of goLimitWindowOrder) {
    const row = limitRow(key, go[key])
    if (!row) return []
    rows.push(row)
  }
  return rows
}
