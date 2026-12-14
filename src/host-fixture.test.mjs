import assert from "node:assert/strict"
import test from "node:test"
import { aggregateUsage, buildUsageBreakdown, cacheHitRate } from "./usage.mjs"

// Host field semantics (session.tokens and assistant.info.tokens), pinned here
// as a fixture — if the host changes a meaning, this test file must be updated
// explicitly:
//   input       = ONLY non-cached input tokens → "Cache Miss"
//   cache.read  = cache hits → "Cache Hit"
//   cache.write = tokens written to the cache
//   output      = visible response tokens WITHOUT reasoning → "Response"
//   reasoning   = separately reported thinking tokens
const modelRef = { providerID: "anthropic", id: "claude-sonnet-4-5" }
const models = [{
  providerID: "anthropic",
  modelID: "claude-sonnet-4-5",
  cost: [{ input: 3, output: 15, cache: { read: 0.3, write: 3.75 } }],
}]
const hostSession = {
  model: modelRef,
  tokens: { input: 30, output: 40, reasoning: 25, cache: { read: 970, write: 30 } },
}
const hostMessages = [{
  type: "assistant",
  info: {
    type: "assistant",
    model: modelRef,
    tokens: { input: 30, output: 40, reasoning: 25, cache: { read: 970, write: 30 } },
  },
}]
const aggregate = (session) => aggregateUsage(
  ["main"],
  () => session,
  () => hostMessages,
  models,
)

test("host field semantics: input is non-cached, output excludes reasoning", () => {
  const usage = aggregate(hostSession)
  const breakdown = buildUsageBreakdown(usage)

  assert.deepEqual(breakdown.input, {
    total: 1_030, // input + cache read + cache write
    cacheHit: 970,
    cacheMiss: 30, // the input counter IS the cache-miss amount
    cacheWrite: 30,
  })
  assert.deepEqual(breakdown.output, {
    total: 65, // output + reasoning
    reasoning: 25,
    response: 40, // response = plain output field, without reasoning
  })
  assert.equal(breakdown.sessionTotal, 1_095)

  // Hit rate: hits / (input + hits + writes)
  const rate = cacheHitRate(usage.input, usage.cacheRead, usage.cacheWrite)
  assert.ok(Math.abs(rate - (970 / 1_030) * 100) < 1e-10, `rate ${rate}`)
})

test("aggregateUsage → buildUsageBreakdown fails closed on an invalid field", () => {
  const broken = {
    ...hostSession,
    tokens: { ...hostSession.tokens, cache: { read: 970, write: -1 } },
  }
  const usage = aggregate(broken)

  // The invalid field is dropped; the valid ones are kept.
  assert.equal(usage.cacheWrite, undefined)
  assert.equal(usage.input, 30)
  assert.equal(usage.cacheRead, 970)
  assert.equal(usage.output, 40)
  assert.equal(usage.reasoning, 25)

  const breakdown = buildUsageBreakdown(usage)
  // A group total only appears when all fields are valid …
  assert.equal(breakdown.input.total, undefined)
  assert.equal(breakdown.sessionTotal, undefined)
  // … the individual values stay visible; the output side is untouched.
  assert.equal(breakdown.input.cacheHit, 970)
  assert.equal(breakdown.input.cacheMiss, 30)
  assert.deepEqual(breakdown.output, { total: 65, reasoning: 25, response: 40 })
})
