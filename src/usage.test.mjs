import assert from "node:assert/strict"
import test from "node:test"
import { buildSessionCostRows } from "./costs.mjs"
import {
  aggregateUsage,
  buildUsageBreakdown,
  cacheHitRate,
  cacheTtlStatus,
  completeCacheHitRate,
  elapsedSince,
  formatElapsed,
  formatPercentage,
  formatPercentageChange,
  formatTokenCount,
  formatTokenTotal,
  formatTokenTotalWithUnit,
  lastCacheCallStats,
  latestAssistantUsage,
  sessionCacheStats,
  usageBarWidths,
} from "./usage.mjs"

test("uses the latest assistant usage and ignores non-assistant messages", () => {
  const messages = [
    { type: "assistant", tokens: { input: 10 } },
    { type: "user", text: "next" },
    { info: { type: "assistant", tokens: { input: 20 } } },
  ]
  assert.equal(latestAssistantUsage(messages), messages[2].info)
})

test("aggregates token usage and estimated cache savings across the session family", () => {
  const sessions = {
    main: {
      model: { providerID: "provider", id: "model" },
      tokens: { input: 100, output: 20, reasoning: 5, cache: { read: 1_000_000, write: 10 } },
    },
    child: {
      model: { providerID: "provider", id: "model" },
      tokens: { input: 50, output: 30, reasoning: 10, cache: { read: 2_000_000, write: 20 } },
    },
  }
  const models = [{
    providerID: "provider",
    modelID: "model",
    cost: [
      { input: 1, output: 2, cache: { read: 0.1, write: 1.25 } },
      { tier: { type: "context", size: 200_000 }, input: 2, output: 4, cache: { read: 0.2, write: 2.5 } },
    ],
  }]
  const usage = aggregateUsage(
    ["main", "child", "child"],
    (id) => sessions[id],
    (id) => [{
      type: "assistant",
      model: sessions[id].model,
      tokens: { ...sessions[id].tokens },
    }],
    models,
  )
  assert.deepEqual({
    input: usage.input,
    cacheRead: usage.cacheRead,
    cacheWrite: usage.cacheWrite,
    output: usage.output,
    reasoning: usage.reasoning,
  }, {
    input: 150,
    cacheRead: 3_000_000,
    cacheWrite: 30,
    output: 50,
    reasoning: 15,
  })
  assert.equal(usage.saved.known, 2)
  assert.equal(usage.saved.missing, 0)
  // Window > 200k → context-tier prices (1.8 + 3.6), minus the write premium (15/1e6)
  const expected = 5.4 - 15 / 1_000_000
  assert.ok(Math.abs(usage.saved.total - expected) < 1e-9)
})

test("uses the matching session location's model catalog for cache savings", () => {
  const sessions = {
    main: {
      model: { providerID: "provider", id: "model-a" },
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1_000_000, write: 0 } },
    },
    child: {
      model: { providerID: "provider", id: "model-b" },
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1_000_000, write: 0 } },
    },
  }
  const modelsBySession = {
    main: [{ providerID: "provider", modelID: "model-a", cost: { input: 1, cache: { read: 0.1 } } }],
    child: [{ providerID: "provider", modelID: "model-b", cost: { input: 2, cache: { read: 0.2 } } }],
  }
  const usage = aggregateUsage(
    ["main", "child"],
    (id) => sessions[id],
    (id) => [{
      type: "assistant",
      model: sessions[id].model,
      tokens: { ...sessions[id].tokens },
    }],
    (id) => modelsBySession[id],
  )
  assert.equal(usage.saved.known, 2)
  assert.equal(usage.saved.missing, 0)
  assert.ok(Math.abs(usage.saved.total - 2.7) < Number.EPSILON)
})

const savingsFor = ({ sessionTokens, callTokens, cost }) => aggregateUsage(
  ["main"],
  () => ({ tokens: sessionTokens }),
  () => [{
    type: "assistant",
    model: { providerID: "provider", id: "model" },
    tokens: callTokens,
  }],
  [{ providerID: "provider", modelID: "model", cost }],
).saved

test("prices cache savings with the context tier when the call window exceeds the threshold", () => {
  const cost = [
    { input: 1, output: 2, cache: { read: 0.1, write: 1.25 } },
    { tier: { type: "context", size: 200_000 }, input: 2, output: 4, cache: { read: 0.2, write: 2.5 } },
  ]
  const savedWithRead = (read) => savingsFor({
    sessionTokens: { input: 0, output: 0, reasoning: 0, cache: { read, write: 0 } },
    callTokens: { input: 0, output: 0, cache: { read, write: 0 } },
    cost,
  })
  const below = savedWithRead(100_000)
  const above = savedWithRead(300_000)
  assert.equal(below.known, 1)
  assert.equal(above.known, 1)
  assert.ok(Math.abs(below.total - 0.09) < 1e-9)
  assert.ok(Math.abs(above.total - 0.54) < 1e-9)
})

test("subtracts cache-write costs and never reports a negative estimate", () => {
  const cost = { input: 1, output: 2, cache: { read: 0.1, write: 1.25 } }
  const savedFor = (read, write) => savingsFor({
    sessionTokens: { input: 0, output: 0, reasoning: 0, cache: { read, write } },
    callTokens: { input: 0, output: 0, cache: { read, write } },
    cost,
  })
  const withWrites = savedFor(1_000_000, 100_000)
  assert.equal(withWrites.known, 1)
  assert.ok(Math.abs(withWrites.total - 0.875) < 1e-9)
  assert.ok(withWrites.total < 0.9)
  const drowned = savedFor(1_000, 100_000)
  assert.equal(drowned.known, 1)
  assert.equal(drowned.total, 0)
})

test("builds input, output, and session totals from the aggregated session family", () => {
  const usage = aggregateUsage(
    ["main", "child"],
    (id) => ({
      main: { tokens: { input: 100, cache: { read: 1_000_000, write: 10 }, output: 20, reasoning: 5 } },
      child: { tokens: { input: 50, cache: { read: 2_000_000, write: 20 }, output: 30, reasoning: 10 } },
    })[id],
    () => [],
    [],
  )
  assert.deepEqual(buildUsageBreakdown(usage), {
    sessionTotal: 3_000_245,
    input: { total: 3_000_180, cacheHit: 3_000_000, cacheMiss: 150, cacheWrite: 30 },
    output: { total: 65, reasoning: 15, response: 50 },
  })
})

test("preserves zero token counts and leaves missing or invalid fields unavailable", () => {
  assert.deepEqual(buildUsageBreakdown({ input: 0, cacheRead: 0, cacheWrite: 0, output: 0, reasoning: 0 }), {
    sessionTotal: 0,
    input: { total: 0, cacheHit: 0, cacheMiss: 0, cacheWrite: 0 },
    output: { total: 0, reasoning: 0, response: 0 },
  })
  assert.deepEqual(buildUsageBreakdown({ input: 10, cacheRead: undefined, cacheWrite: -1, output: NaN, reasoning: Infinity }), {
    sessionTotal: undefined,
    input: { total: undefined, cacheHit: undefined, cacheMiss: 10, cacheWrite: undefined },
    output: { total: undefined, reasoning: undefined, response: undefined },
  })
})

test("aggregates persistent counters independently when a family field is missing or invalid", () => {
  const usage = aggregateUsage(
    ["main", "child"],
    (id) => ({
      main: { tokens: { input: 5, cache: { read: 2, write: 1 }, output: 8, reasoning: 3 } },
      child: { tokens: { input: undefined, cache: { read: 0, write: 0 }, output: NaN, reasoning: 10 } },
    })[id],
    () => [],
    [],
  )
  assert.deepEqual(usage, {
    input: undefined,
    cacheRead: 2,
    cacheWrite: 1,
    output: undefined,
    reasoning: 13,
    saved: { total: 0, known: 1, missing: 1 },
  })
})

test("returns unavailable usage when every counter is invalid", () => {
  assert.equal(aggregateUsage(
    ["main"],
    () => ({ tokens: { input: -1, cache: { read: NaN, write: -1 }, output: Infinity, reasoning: undefined } }),
    () => [],
    [],
  ), undefined)
})

test("preserves valid zero counters in aggregated usage", () => {
  assert.deepEqual(aggregateUsage(
    ["main"],
    () => ({ tokens: { input: 0, cache: { read: 0, write: 0 }, output: 0, reasoning: 0 } }),
    () => [],
    [],
  ), {
    input: 0,
    cacheRead: 0,
    cacheWrite: 0,
    output: 0,
    reasoning: 0,
    saved: { total: 0, known: 1, missing: 0 },
  })
})

test("adds reasoning to visible output when calculating the output total", () => {
  assert.deepEqual(buildUsageBreakdown({ input: 1, cacheRead: 0, cacheWrite: 0, output: 4, reasoning: 5 }), {
    sessionTotal: 10,
    input: { total: 1, cacheHit: 0, cacheMiss: 1, cacheWrite: 0 },
    output: { total: 9, reasoning: 5, response: 4 },
  })
})

test("rounds proportional usage bar widths to fill the requested width", () => {
  assert.deepEqual(usageBarWidths([1, 2, 1], 10), [3, 5, 2])
  assert.deepEqual(usageBarWidths([1, 1, 1], 5), [2, 2, 1])
  assert.deepEqual(usageBarWidths([0, 3], 8), [0, 8])
})

test("omits usage bar widths for missing, invalid, or zero distributions", () => {
  for (const [values, width] of [
    [undefined, 5],
    [[], 5],
    [[0, 0], 5],
    [[1, undefined], 5],
    [[1, -1], 5],
    [[1, NaN], 5],
    [[1, 2], 0],
    [[1, 2], 2.5],
  ]) {
    assert.equal(usageBarWidths(values, width), undefined)
  }
})

test("treats a malformed cost catalog as unavailable savings", () => {
  const usage = aggregateUsage(
    ["main"],
    () => ({ tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1_000_000, write: 0 } } }),
    () => [{
      type: "assistant",
      model: { providerID: "provider", id: "model" },
      tokens: { input: 0, cache: { read: 1_000_000, write: 0 } },
    }],
    [{ providerID: "provider", modelID: "model", cost: [null, "invalid", 42] }],
  )

  assert.deepEqual(usage.saved, { total: 0, known: 0, missing: 1 })
})

test("leaves estimated cache savings unpriced when model pricing is missing", () => {
  const usage = aggregateUsage(
    ["main"],
    () => ({ tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1, write: 0 } } }),
    () => [{
      info: {
        type: "assistant",
        model: { providerID: "provider", id: "unknown" },
        tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1, write: 0 } },
      },
    }],
    [],
  )
  assert.deepEqual(usage.saved, { total: 0, known: 0, missing: 1 })
})

test("leaves cache savings unpriced when message history cannot establish a model", () => {
  const usage = aggregateUsage(
    ["main"],
    () => ({
      model: { providerID: "provider", id: "model" },
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1, write: 0 } },
    }),
    () => [],
    [{ providerID: "provider", modelID: "model", cost: { input: 1, cache: { read: 0.1 } } }],
  )
  assert.deepEqual(usage.saved, { total: 0, known: 0, missing: 1 })
})

test("leaves cache savings unpriced when no retained call reports cache reads", () => {
  const usage = aggregateUsage(
    ["main"],
    () => ({
      model: { providerID: "provider", id: "model" },
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1_000_000, write: 0 } },
    }),
    () => [{
      info: {
        type: "assistant",
        model: { providerID: "provider", id: "model" },
        tokens: { input: 5, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      },
    }],
    [{ providerID: "provider", modelID: "model", cost: { input: 1, cache: { read: 0.1 } } }],
  )
  assert.deepEqual(usage.saved, { total: 0, known: 0, missing: 1 })
})

test("keeps usage available when message history has a malformed shape", () => {
  const usage = aggregateUsage(
    ["main"],
    () => ({ tokens: { input: 3, output: 2, reasoning: 0, cache: { read: 1, write: 0 } } }),
    () => ({ unexpected: true }),
    [],
  )
  assert.deepEqual(usage, {
    input: 3,
    cacheRead: 1,
    cacheWrite: 0,
    output: 2,
    reasoning: 0,
    saved: { total: 0, known: 0, missing: 1 },
  })
  assert.equal(latestAssistantUsage({ unexpected: true }), undefined)
  assert.equal(lastCacheCallStats({ unexpected: true }), undefined)
})

test("prices each call under its own model when session history switches models", () => {
  const usage = aggregateUsage(
    ["main"],
    () => ({
      model: { providerID: "provider", id: "model-b" },
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1_000_000, write: 0 } },
    }),
    () => [
      { info: {
        type: "assistant",
        model: { providerID: "provider", id: "model-a" },
        tokens: { input: 0, cache: { read: 600_000, write: 0 } },
      } },
      { info: {
        type: "assistant",
        model: { providerID: "provider", id: "model-b" },
        tokens: { input: 0, cache: { read: 400_000, write: 0 } },
      } },
    ],
    [
      { providerID: "provider", modelID: "model-a", cost: { input: 1, cache: { read: 0.1 } } },
      { providerID: "provider", modelID: "model-b", cost: { input: 2, cache: { read: 0.2 } } },
    ],
  )
  assert.equal(usage.saved.known, 1)
  assert.equal(usage.saved.missing, 0)
  assert.ok(Math.abs(usage.saved.total - 1.26) < 1e-12)
})

test("prices a compacted session's retained calls instead of dropping the session", () => {
  const models = [{ providerID: "provider", modelID: "model-a", cost: { input: 1, cache: { read: 0.1 } } }]
  const session = { tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1_000_000, write: 0 } } }
  const call = {
    info: {
      type: "assistant",
      model: { providerID: "provider", id: "model-a" },
      tokens: { input: 0, cache: { read: 1_000_000, write: 0 } },
    },
  }
  const savedRow = (saved) => buildSessionCostRows(0, { total: 0, known: 1, missing: 0 }, 1, saved)[2].value

  const compacted = aggregateUsage(["main"], () => session, () => [{ type: "compaction", status: "completed" }, call], models)
  assert.equal(compacted.saved.known, 1)
  assert.equal(compacted.saved.missing, 1)
  assert.ok(Math.abs(compacted.saved.total - 0.9) < 1e-12)
  assert.equal(savedRow(compacted.saved), "~$0.9000 (partial)")

  const unpriceable = aggregateUsage(["main"], () => session, () => [{ type: "compaction", status: "completed" }], models)
  assert.deepEqual(unpriceable.saved, { total: 0, known: 0, missing: 1 })
  assert.equal(savedRow(unpriceable.saved), "unavailable")
})

test("keeps a session priced when one call reports no cache reads", () => {
  const model = { providerID: "provider", id: "model" }
  const usage = aggregateUsage(
    ["main"],
    () => ({ tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1_000_000, write: 0 } } }),
    () => [
      { info: { type: "assistant", model, tokens: { input: 10, cache: { read: 400_000, write: 0 } } } },
      { info: { type: "assistant", model, tokens: { input: 10 } } },
      { info: { type: "assistant", model, tokens: { input: 10, cache: { read: 600_000, write: 0 } } } },
    ],
    [{ providerID: "provider", modelID: "model", cost: { input: 1, cache: { read: 0.1 } } }],
  )
  assert.equal(usage.saved.known, 1)
  assert.equal(usage.saved.missing, 0)
  assert.ok(Math.abs(usage.saved.total - 0.9) < 1e-12)
})

test("marks lifetime cache reads that no visible call explains as partial", () => {
  const usage = aggregateUsage(
    ["main"],
    () => ({ tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 1_000_000, write: 0 } } }),
    () => [{
      info: {
        type: "assistant",
        model: { providerID: "provider", id: "model" },
        tokens: { input: 0, cache: { read: 400_000, write: 0 } },
      },
    }],
    [{ providerID: "provider", modelID: "model", cost: { input: 1, cache: { read: 0.1 } } }],
  )
  assert.equal(usage.saved.known, 1)
  assert.equal(usage.saved.missing, 1)
  assert.ok(Math.abs(usage.saved.total - 0.36) < 1e-12)
})

test("formats token totals with compact suffixes", () => {
  assert.equal(formatTokenTotal(850), "850")
  assert.equal(formatTokenTotal(66_493_563), "66M")
  assert.equal(formatTokenTotal(872_000), "872K")
  assert.equal(formatTokenTotal(1_234_000_000), "1.2B")
})

test("appends the unit only to valid token totals", () => {
  assert.equal(formatTokenTotalWithUnit(872_000), "872K tok")
  assert.equal(formatTokenTotalWithUnit(undefined), "—")
  assert.equal(formatTokenTotalWithUnit(-1), "—")
  assert.equal(formatTokenTotalWithUnit(NaN), "—")
})

test("computes the family rate only from complete cache counters", () => {
  assert.equal(completeCacheHitRate(700, 300, 0), 30)
  assert.equal(completeCacheHitRate(700, 300, 1_000), 15)
  assert.equal(completeCacheHitRate(700, 300, undefined), undefined)
  assert.equal(completeCacheHitRate(undefined, 300, 0), undefined)
  assert.equal(completeCacheHitRate(700, undefined, 0), undefined)
  assert.equal(completeCacheHitRate(700, 300, -1), undefined)
  assert.equal(completeCacheHitRate(700, "300", 0), undefined)
  assert.equal(completeCacheHitRate(0, 0, 0), undefined)
})

test("calculates family and per-session cache hit rates and call changes", () => {
  assert.equal(cacheHitRate(700, 300), 30)
  assert.equal(cacheHitRate(0, 0), undefined)
  assert.equal(cacheHitRate(Number.MAX_VALUE, Number.MAX_VALUE), 50)
  assert.equal(cacheHitRate(3, 1), 25)
  // Cache writes count as misses in the denominator
  assert.equal(cacheHitRate(700, 300, 0), 30)
  assert.equal(cacheHitRate(700, 300, 1_000), 15)
  const messages = {
    main: [
      {
        info: {
          type: "assistant",
          time: { created: 1_000, completed: 1_100 },
          tokens: { input: 60, cache: { read: 40, write: 0 } },
        },
      },
      {
        info: {
          type: "assistant",
          time: { created: 1_200, completed: 1_300 },
          tokens: { input: 75, cache: { read: 25, write: 0 } },
        },
      },
    ],
    child: [
      {
        info: {
          type: "assistant",
          time: { created: 2_000, completed: 2_100 },
          tokens: { input: 50, cache: { read: 50, write: 0 } },
        },
      },
      {
        info: {
          type: "assistant",
          time: { created: 2_200, completed: 2_300 },
          tokens: { input: 40, cache: { read: 60, write: 60 } },
        },
      },
    ],
  }
  const mainStats = sessionCacheStats({ tokens: { input: 900, cache: { read: 100, write: 0 } } }, messages.main)
  const childStats = sessionCacheStats({ tokens: { input: 50, cache: { read: 50, write: 0 } } }, messages.child)
  assert.deepEqual(mainStats, {
    rate: 10,
    lastCall: { rate: 25, change: -15, timestamp: 1_300 },
  })
  assert.deepEqual(childStats, {
    rate: 50,
    lastCall: { rate: 37.5, change: -12.5, timestamp: 2_300 },
  })
  const familyRate = cacheHitRate(900 + 50, 100 + 50, 0)
  assert.ok(Math.abs(familyRate - 13.636363636363637) < 1e-12)
  assert.notEqual(familyRate, (mainStats.rate + childStats.rate) / 2)
  assert.deepEqual(sessionCacheStats(undefined, undefined), { rate: undefined, lastCall: undefined })
})

test("orders calls with valid timestamps after calls missing timestamps", () => {
  const messages = {
    first: [{ info: {
      type: "assistant",
      time: { created: 300 },
      tokens: { input: 3, cache: { read: 1 } },
    } }],
    missing: [{ info: {
      type: "assistant",
      tokens: { input: 1, cache: { read: 1 } },
    } }],
    last: [{ info: {
      type: "assistant",
      time: { created: 200 },
      tokens: { input: 1, cache: { read: 3 } },
    } }],
  }
  assert.deepEqual(lastCacheCallStats([...messages.first, ...messages.missing, ...messages.last]), {
    rate: 25,
    change: -50,
    timestamp: 300,
  })
})

test("formats cache percentages and TTL thresholds", () => {
  assert.equal(formatPercentage(42.268), "42.26%")
  assert.equal(formatPercentage(99.9985), "99.99%")
  assert.equal(formatPercentage(0.29), "0.29%")
  assert.equal(formatPercentage(100), "100.00%")
  assert.equal(formatPercentageChange(5.2), "↑5.2%")
  assert.equal(formatPercentageChange(-3), "↓3.0%")
  assert.equal(formatPercentageChange(0), "→0.0%")
  assert.equal(formatElapsed(135_000), "2m 15s")
  assert.equal(cacheTtlStatus(179_999), "fresh")
  assert.equal(cacheTtlStatus(180_000), "aging")
  assert.equal(cacheTtlStatus(299_999), "aging")
  assert.equal(cacheTtlStatus(300_000), "stale")
})

test("tracks per-session cache ages and handles a missing timestamp", () => {
  const now = 300_000
  const statsFor = (timestamp) => sessionCacheStats(
    { tokens: { input: 1, cache: { read: 1, write: 0 } } },
    [{ info: {
      type: "assistant",
      time: timestamp === undefined ? {} : { completed: timestamp },
      tokens: { input: 1, cache: { read: 1, write: 0 } },
    } }],
  )
  const mainCall = statsFor(120_001).lastCall
  const childCall = statsFor(120_000).lastCall
  const missingCall = statsFor(undefined).lastCall

  assert.equal(elapsedSince(mainCall.timestamp, now), 179_999)
  assert.equal(cacheTtlStatus(elapsedSince(mainCall.timestamp, now)), "fresh")
  assert.equal(elapsedSince(childCall.timestamp, now), 180_000)
  assert.equal(cacheTtlStatus(elapsedSince(childCall.timestamp, now)), "aging")
  assert.equal(elapsedSince(0, now), 300_000)
  assert.equal(cacheTtlStatus(elapsedSince(0, now)), "stale")
  assert.equal(missingCall.timestamp, undefined)
  assert.equal(elapsedSince(missingCall.timestamp, now), undefined)
  assert.equal(formatElapsed(elapsedSince(missingCall.timestamp, now)), "—")
})

test("formats context token counts compactly", () => {
  assert.equal(formatTokenCount(850), "850")
  assert.equal(formatTokenCount(1_234), "1.2k")
  assert.equal(formatTokenCount(124_000), "124k")
  assert.equal(formatTokenCount(999_999), "1m")
  assert.equal(formatTokenCount(1_234_000), "1.2m")
  assert.equal(formatTokenCount(1_234_000_000), "1.2b")
})
