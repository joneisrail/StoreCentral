import type { HttpTypes } from "@medusajs/types"

export type TrackingLabel = {
  number: string | null
  url: string | null
}

export type OrderFulfillmentView = {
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
 * The tracking labels of every fulfillment that has not been canceled. The
 * Store API types do not list `labels` on an order fulfillment, so the field
 * is read defensively.
 */
export function orderFulfillments(
  order: Pick<HttpTypes.StoreOrder, "fulfillments">
): OrderFulfillmentView[] {
  const fulfillments = Array.isArray(order.fulfillments)
    ? (order.fulfillments as unknown as Array<Record<string, unknown>>)
    : []

  return fulfillments
    .filter((f) => f && typeof f === "object" && !f.canceled_at)
    .map((f, index) => {
      const rawLabels = Array.isArray(f.labels)
        ? (f.labels as Array<Record<string, unknown>>)
        : []
      const labels = rawLabels
        .filter((l) => l && typeof l === "object")
        .map((l) => ({
          number: text(l.tracking_number),
          url: safeTrackingUrl(l.tracking_url) ?? safeTrackingUrl(l.label_url),
        }))
        .filter((l) => l.number || l.url)
      return { id: text(f.id) ?? `fulfillment-${index}`, labels }
    })
}
