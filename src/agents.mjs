import stringWidth from "string-width"
import { formatCost } from "./costs.mjs"
import { formatTokenCount, formatTokenTotal } from "./usage.mjs"
export { contextFillColor, getThemeColors } from "./theme.mjs"

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" })

export function buildAgentRows(sessionIDs, getSession, getCost) {
  const uniqueIDs = [...new Set(sessionIDs.filter(Boolean))]

  return uniqueIDs.map((sessionID, index) => {
    const session = getSession(sessionID)
    const detail = (typeof session?.title === "string" && session.title) ||
      (typeof session?.agent === "string" && session.agent) || sessionID
    return {
      sessionID,
      label: detail,
      isMain: index === 0,
      cost: formatCost(getCost(sessionID)),
    }
  })
}

const activeSubagentRank = { question: 0, working: 1 }

// Active subagents lead, then observed finishes newest-first, then rows whose
// finish time is unknown in family order. Rows without a known status sink last.
export function sortSubagentsByActivity(rows, finishIndex) {
  const finishIndexOf = (row) => finishIndex?.get?.(row?.sessionID)
  return [...rows].sort((a, b) => {
    const rankA = activeSubagentRank[a?.status]
    const rankB = activeSubagentRank[b?.status]
    if (rankA !== undefined || rankB !== undefined) {
      if (rankA === undefined) return 1
      if (rankB === undefined) return -1
      return rankA - rankB
    }
    const indexA = finishIndexOf(a)
    const indexB = finishIndexOf(b)
    if (indexA !== undefined && indexB !== undefined) return indexB - indexA
    if (indexA !== undefined) return -1
    if (indexB !== undefined) return 1
    const knownA = typeof a?.status === "string"
    const knownB = typeof b?.status === "string"
    if (knownA !== knownB) return knownA ? -1 : 1
    return 0
  })
}

export function sortSubagentSessionIDs(rows, finishIndex) {
  return sortSubagentsByActivity(rows, finishIndex).map((row) => row.sessionID)
}

export function truncateAgentTitle(title, width) {
  if (typeof title !== "string" || !Number.isFinite(width) || width < 1) return ""
  const limit = Math.floor(width)
  if (stringWidth(title) <= limit) return title

  const ellipsis = "…"
  const titleWidth = limit - stringWidth(ellipsis)
  let result = ""
  let resultWidth = 0
  for (const { segment } of graphemes.segment(title)) {
    const segmentWidth = stringWidth(segment)
    if (resultWidth + segmentWidth > titleWidth) break
    result += segment
    resultWidth += segmentWidth
  }
  return `${result}${ellipsis}`
}

export function familyEventSessionIDs(familyIDs, event) {
  const affected = new Set(Array.isArray(familyIDs) ? familyIDs : [])
  const data = event?.data
  if (!data) return []
  const sessionID = data.sessionID ?? data.form?.sessionID

  if (affected.has(sessionID)) return [sessionID]
  if (data.parentID && affected.has(data.parentID) && sessionID) {
    return [data.parentID, sessionID]
  }
  return []
}

export function getSessionLocation(session, fallback) {
  return session?.location ?? fallback
}

// Two locations describe the same workspace when directory and workspace ID match.
export function locationKey(value) {
  return JSON.stringify([value.directory, value.workspaceID])
}

export function hasPendingInput(permissionList, formList) {
  return (Array.isArray(permissionList) && permissionList.length > 0) ||
    (Array.isArray(formList) && formList.length > 0)
}

export function getAgentStatus(status, waitingForInput, isExecuting = false, result) {
  if (waitingForInput) return "question"
  if (isExecuting || status === "running" || status?.type === "busy" || status?.type === "retry") {
    return "working"
  }
  if (result === "success") return "complete"
  if (result === "aborted") return "aborted"
  if (result === "error") return "error"
  return "idle"
}

export function formatContextFill(fill) {
  if (!fill) return "unavailable"

  return `${formatContextUsed(fill.used)} / ${formatTokenTotal(fill.limit)} tok`
}

function formatContextUsed(value) {
  if (!Number.isFinite(value) || value < 0 || value < 1_000) return formatTokenCount(value)

  const thousands = Number((value / 1_000).toFixed(1))
  if (thousands < 1_000) return `${thousands.toFixed(1)}k`

  const millions = Number((value / 1_000_000).toFixed(1))
  if (millions < 1_000) return `${millions.toFixed(1)}m`

  return `${(value / 1_000_000_000).toFixed(1)}b`
}
