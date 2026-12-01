/** Pure helpers for reindex-recent-products.ts. No Medusa imports. */
export const DEFAULT_SINCE_HOURS = 12
export const MAX_SINCE_HOURS = 720

/** Parses REINDEX_SINCE_HOURS: an integer 1..720. Anything else falls back to 12 with `warning` set. */
export function parseSinceHours(raw: string | undefined): { hours: number; warning?: string } {
  const text = raw?.trim()
  if (!text) return { hours: DEFAULT_SINCE_HOURS }
  const n = /^\d+$/.test(text) ? Number(text) : NaN
  if (Number.isInteger(n) && n >= 1 && n <= MAX_SINCE_HOURS) return { hours: n }
  return {
    hours: DEFAULT_SINCE_HOURS,
    warning: `REINDEX_SINCE_HOURS must be an integer from 1 to ${MAX_SINCE_HOURS}; using ${DEFAULT_SINCE_HOURS}`,
  }
}

/** The reindex job runs asynchronously inside the exec process; wait long enough for it, capped at 5 minutes. */
export function waitMs(productCount: number): number {
  return Math.min(300_000, 20_000 + productCount * 25)
}
