import assert from "node:assert/strict"
import test from "node:test"
import { findModel, formatModelRate, getModelBaseCost, getModelCostTiers } from "./models.mjs"

test("handles missing or invalid model catalogs and null entries", () => {
  const modelRef = { providerID: "provider", id: "model-id" }
  const model = { providerID: "provider", modelID: "model-id", name: "Friendly model" }

  for (const models of [undefined, null, {}, "invalid"]) {
    assert.equal(findModel(modelRef, models), undefined)
  }

  assert.equal(findModel(modelRef, [null, undefined, model]), model)
  assert.equal(findModel(modelRef, [null, undefined]), undefined)
})

test("normalizes cost catalogs to object tiers", () => {
  const base = { input: 0.1, output: 0.5, cache: { read: 0.01, write: 0 } }
  const tier = { tier: { type: "context", size: 200_000 }, input: 0.2, output: 1 }

  assert.deepEqual(getModelCostTiers(undefined), [])
  assert.deepEqual(getModelCostTiers({}), [])
  for (const cost of [null, "invalid", 42, true]) {
    assert.deepEqual(getModelCostTiers({ cost }), [])
    assert.equal(getModelBaseCost({ cost }), undefined)
  }
  assert.deepEqual(getModelCostTiers({ cost: base }), [base])
  assert.deepEqual(getModelCostTiers({ cost: [null, undefined, 42, "tier", [], base, tier] }), [base, tier])
  assert.deepEqual(getModelCostTiers({ cost: [] }), [])
  assert.deepEqual(getModelCostTiers({ cost: [[]] }), [])
  assert.equal(getModelBaseCost({ cost: [[]] }), undefined)
  assert.equal(getModelBaseCost({ cost: [null, "invalid", base, tier] }), base)
})

test("reads base and tiered model prices for the details overlay", () => {
  const model = {
    cost: [
      { input: 0.1, output: 0.5, cache: { read: 0.01, write: 0 } },
      { tier: { type: "context", size: 200_000 }, input: 0.2, output: 1, cache: { read: 0.02, write: 0 } },
    ],
  }
  assert.equal(getModelCostTiers(model).length, 2)
  assert.equal(getModelBaseCost(model), model.cost[0])
  assert.equal(formatModelRate(0.1), "$0.10/M")
  assert.equal(formatModelRate(0.003), "$0.003/M")
  assert.equal(formatModelRate(undefined), "unavailable")
})
