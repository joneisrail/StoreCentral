"use server"

import {
  type ActionResult,
  type CheckoutErrorCode,
  CHECKOUT_ERROR_MESSAGES,
  mapCheckoutError,
} from "@lib/util/checkout-errors"
import { redirect } from "next/navigation"
import {
  applyPromotionCode,
  completeCart,
  deleteLineItem,
  initiatePaymentSession,
  removeDiscount,
  retrieveCart,
  setShippingMethod,
  updateLineItem,
} from "./cart"
import { getCartId } from "./cookies"

// Server actions mask thrown messages in production, so the checkout UI calls
// these instead of cart.ts directly. They never throw (except Next's redirect)
// and every error text comes from CHECKOUT_ERROR_MESSAGES.

const fail = (code: CheckoutErrorCode): ActionResult<never> => ({
  ok: false,
  code,
  error: CHECKOUT_ERROR_MESSAGES[code],
})

// Next's redirect() throws an error whose digest starts with NEXT_REDIRECT. It
// must reach Next untouched.
const isRedirect = (error: unknown) => {
  const digest = (error as { digest?: unknown } | null)?.digest
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")
}

// Logs a fixed label and the HTTP status only: messages and bodies can carry
// customer data or secrets.
const failFrom = (label: string, error: unknown): ActionResult<never> => {
  if (isRedirect(error)) {
    throw error
  }
  const status = (error as { status?: unknown } | null)?.status
  console.error(
    `Checkout ${label} failed`,
    typeof status === "number" ? status : ""
  )
  return fail(mapCheckoutError(error).code)
}

const orderConfirmedPath = (orderId: string) => `/order/${orderId}/confirmed`

type CompleteOutcome =
  | { kind: "order"; orderId: string }
  | { kind: "failed"; error: unknown }

const attemptCompletion = async (cartId: string): Promise<CompleteOutcome> => {
  try {
    const res = await completeCart(cartId)
    if (res?.type === "order") {
      return { kind: "order", orderId: res.order.id }
    }
    return { kind: "failed", error: res?.error ?? res }
  } catch (error) {
    return { kind: "failed", error }
  }
}

/**
 * Completes the cart. A created order redirects to its confirmation page.
 * When the cart was already completed (a double submit or a retry), the
 * completion is asked once more: Medusa resolves a cart that has an order to
 * that order, so the shopper lands on its confirmation; if it still can't be
 * found the result is `cart_completed`.
 */
export async function placeOrderAction(
  cartId?: string
): Promise<ActionResult> {
  let id: string | undefined
  try {
    id = cartId || (await getCartId())
  } catch (error) {
    return failFrom("place order", error)
  }
  if (!id) {
    return fail("cart_expired")
  }

  let outcome = await attemptCompletion(id)

  if (
    outcome.kind === "failed" &&
    mapCheckoutError(outcome.error).code === "cart_completed"
  ) {
    const retry = await attemptCompletion(id)
    outcome =
      retry.kind === "order" ? retry : { kind: "failed", error: outcome.error }
  }

  if (outcome.kind === "order") {
    // Outside any try/catch so NEXT_REDIRECT propagates.
    redirect(orderConfirmedPath(outcome.orderId))
  }

  return failFrom("place order", outcome.error)
}

export async function applyPromotionAction(
  code: string
): Promise<ActionResult> {
  const trimmed = typeof code === "string" ? code.trim() : ""
  if (!trimmed) {
    return fail("discount_invalid")
  }
  try {
    const cart = await applyPromotionCode(trimmed)
    const applied = (cart?.promotions ?? []).some(
      (promotion) => promotion.code?.toLowerCase() === trimmed.toLowerCase()
    )
    // Medusa accepts an existing code whose rules don't match the cart (or
    // whose campaign is over) without applying it.
    return applied ? { ok: true } : fail("discount_invalid")
  } catch (error) {
    return failFrom("apply promotion", error)
  }
}

export async function removePromotionAction(
  code: string
): Promise<ActionResult> {
  try {
    await removeDiscount(code)
    return { ok: true }
  } catch (error) {
    return failFrom("remove promotion", error)
  }
}

export async function setShippingMethodAction({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}): Promise<ActionResult> {
  try {
    await setShippingMethod({ cartId, shippingMethodId })
    return { ok: true }
  } catch (error) {
    return failFrom("set shipping method", error)
  }
}

/** Starts (or switches to) a payment session with the given provider. */
export async function startPaymentAction(
  providerId: string
): Promise<ActionResult> {
  try {
    const cart = await retrieveCart(undefined, "id,*payment_collection")
    if (!cart) {
      return fail("cart_expired")
    }
    await initiatePaymentSession(cart, { provider_id: providerId })
    return { ok: true }
  } catch (error) {
    return failFrom("start payment", error)
  }
}

export async function updateLineAction({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}): Promise<ActionResult> {
  try {
    await updateLineItem({ lineId, quantity })
    return { ok: true }
  } catch (error) {
    return failFrom("update line", error)
  }
}

export async function removeLineAction(lineId: string): Promise<ActionResult> {
  try {
    await deleteLineItem(lineId)
    return { ok: true }
  } catch (error) {
    return failFrom("remove line", error)
  }
}
