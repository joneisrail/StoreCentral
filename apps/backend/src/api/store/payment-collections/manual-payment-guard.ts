import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import {
  MANUAL_PAYMENT_NOT_ALLOWED_MESSAGE,
  MANUAL_PAYMENT_PROVIDER_ID,
  isManualPaymentAllowed,
} from "../../../config/manual-payment"

type CartChannel = { channelId?: string | null; channelName?: string | null }

/** The sales channel of the cart linked to the payment collection, or empty when there is none. */
async function cartChannel(
  req: MedusaRequest,
  paymentCollectionId: string
): Promise<CartChannel> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "payment_collection",
    fields: ["id", "cart.id", "cart.sales_channel_id", "cart.sales_channel.name"],
    filters: { id: paymentCollectionId },
  })
  const cart = (data?.[0] as any)?.cart
  if (!cart?.id) {
    return {}
  }
  return {
    channelId: cart.sales_channel_id ?? null,
    channelName: cart.sales_channel?.name ?? null,
  }
}

/**
 * Guards POST /store/payment-collections/:id/payment-sessions. The manual
 * provider (pp_system_default) authorizes without taking money, so the Store
 * API accepts it only for a cart in an allow-listed sales channel (the POS by
 * default, see MANUAL_PAYMENT_SALES_CHANNELS). Every other provider passes
 * through untouched. A cart that cannot be resolved is rejected.
 */
export async function guardManualPaymentSession(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction
) {
  const providerId = (req.body as any)?.provider_id
  if (providerId !== MANUAL_PAYMENT_PROVIDER_ID) {
    return next()
  }

  let channel: CartChannel = {}
  try {
    channel = await cartChannel(req, req.params.id)
  } catch {
    channel = {}
  }

  if (!isManualPaymentAllowed({ providerId, ...channel }, process.env)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      MANUAL_PAYMENT_NOT_ALLOWED_MESSAGE
    )
  }
  return next()
}
