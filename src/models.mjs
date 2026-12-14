export function findModel(modelRef, models) {
  if (!modelRef || !Array.isArray(models)) return undefined
  return models.find((entry) =>
    entry?.providerID === modelRef.providerID &&
    (entry?.modelID === modelRef.id || entry?.id === modelRef.id),
  )
}

export function getModelCostTiers(model) {
  // A malformed entry must never reach numeric code: keep only object tiers.
  if (Array.isArray(model?.cost)) {
    return model.cost.filter((entry) => entry !== null && typeof entry === "object" && !Array.isArray(entry))
  }
  return model?.cost !== null && typeof model?.cost === "object" && !Array.isArray(model?.cost)
    ? [model.cost]
    : []
}

export function getModelBaseCost(model) {
  const tiers = getModelCostTiers(model)
  return tiers.find((entry) => !entry.tier) ?? tiers[0]
}

export function formatModelRate(value) {
  if (!Number.isFinite(value) || value < 0) return "unavailable"
  return `${new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  }).format(value)}/M`
}
