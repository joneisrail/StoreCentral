export type TrackingLabel = {
  tracking_number: string | null
  tracking_url: string | null
}

export type OrderTracking = {
  id: string
  labels: TrackingLabel[]
}

/**
 * Returns the URL only when it is an absolute http(s) URL. Anything else
 * (javascript:, data:, relative or malformed values) gives `null`, so it can
 * never become an href.
 */
export function safeTrackingUrl(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null
  } catch {
    return null
  }
}

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null

/**
 * Projects the tracking route's response to `{ id, labels }` per fulfillment
 * that has not been canceled. Only tracking_number and tracking_url are read;
 * anything else in the payload is dropped.
 */
export function projectTracking(raw: unknown): OrderTracking[] {
  const list = (raw as { fulfillments?: unknown } | null)?.fulfillments
  if (!Array.isArray(list)) return []

  return list
    .filter(
      (f): f is Record<string, unknown> =>
        !!f && typeof f === "object" && !(f as { canceled_at?: unknown }).canceled_at
    )
    .map((f, index) => {
      const labels = (Array.isArray(f.labels) ? f.labels : [])
        .filter((l): l is Record<string, unknown> => !!l && typeof l === "object")
        .map((l) => ({
          tracking_number: text(l.tracking_number),
          tracking_url: text(l.tracking_url),
        }))
        .filter((l) => l.tracking_number || l.tracking_url)
      return { id: text(f.id) ?? `fulfillment-${index}`, labels }
    })
}
