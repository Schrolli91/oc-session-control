import { CACHE_FRESH_WINDOW_MS } from "./cache-policy.mjs"

// Main stays visible in both states; subagents only survive a collapsed Cache
// section while their latest hit is younger than the five-minute window.
export function cacheAgentVisible(isMain, timestamp, now, collapsed) {
  if (isMain || !collapsed) return true
  return Number.isFinite(timestamp) && now - timestamp < CACHE_FRESH_WINDOW_MS
}

export function cacheTtlTimerEligible(timestamp) {
  return Number.isFinite(timestamp)
}

export function syncDashboardTimer(timer, scope, eligible, callback, delay) {
  if (timer && (!eligible || timer.scope !== scope)) {
    clearInterval(timer.handle)
    timer = undefined
  }
  if (eligible && !timer) timer = { scope, handle: setInterval(callback, delay) }
  return timer
}

export function clearDashboardTimer(timer) {
  if (timer) clearInterval(timer.handle)
}
