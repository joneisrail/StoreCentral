import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

type GraphLabel = { tracking_number?: unknown; tracking_url?: unknown }
type GraphFulfillment = {
  id?: unknown
  canceled_at?: unknown
  labels?: GraphLabel[] | null
}

const str = (v: unknown): string | null => (typeof v === "string" ? v : null)

/**
 * Tracking for one of the signed-in customer's orders. Ownership is part of
 * the query filter, so an order that is unknown or belongs to someone else
 * gives the same 404. The response is projected field by field: nothing the
 * graph returns beyond these fields (label_url, data, metadata, provider ids)
 * can reach the browser.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "fulfillments.id",
      "fulfillments.canceled_at",
      "fulfillments.labels.tracking_number",
      "fulfillments.labels.tracking_url",
    ],
    filters: { id: req.params.id, customer_id: req.auth_context.actor_id },
  })

  const order = (data as Array<{ fulfillments?: GraphFulfillment[] | null }>)?.[0]
  if (!order) {
    return res.status(404).json({ message: "Order not found" })
  }

  const fulfillments = (order.fulfillments ?? []).map((f) => ({
    id: str(f.id),
    canceled_at: f.canceled_at ? String(f.canceled_at) : null,
    labels: (f.labels ?? []).map((l) => ({
      tracking_number: str(l.tracking_number),
      tracking_url: str(l.tracking_url),
    })),
  }))

  return res.json({ fulfillments })
}
