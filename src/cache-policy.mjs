// Shared cache freshness policy: a cache hit stays visible for five minutes and
// counts as fresh for the first three.
export const CACHE_FRESH_WINDOW_MS = 5 * 60_000

export const CACHE_AGING_WINDOW_MS = 3 * 60_000
