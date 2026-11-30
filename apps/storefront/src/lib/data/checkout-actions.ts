"use server"

import {
  type ActionResult,
  type CheckoutErrorCode,
  CHECKOUT_ERROR_MESSAGES,
  mapCheckoutError,
} from "@lib/util/checkout-errors"
import { isStripeLike } from "@lib/util/payment-providers"
import { redirect } from "next/navigation"
import {
  addToCart,
  applyPromotionCode,
  completeCart,
  deleteLineItem,
  initiatePaymentSession,
  orderOfCompletedCart,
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
const failFrom = (
  label: string,
  error: unknown,
  pick: (code: CheckoutErrorCode, error: unknown) => CheckoutErrorCode = (
    code
  ) => code
): ActionResult<never> => {
  if (isRedirect(error)) {
    throw error
  }
  const status = (error as { status?: unknown } | null)?.status
  console.error(
    `Checkout ${label} failed`,
    typeof status === "number" ? status : ""
  )
  return fail(pick(mapCheckoutError(error).code, error))
}

// A failure is a genuine network failure only when no HTTP response arrived
// at all; any response (even one whose text mentions a timeout) has a status.
const isNoResponseNetworkFailure = (code: CheckoutErrorCode, error: unknown) =>
  code === "network" &&
  typeof (error as { status?: unknown } | null)?.status !== "number"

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
 * Completes the shopper's cookie cart; a supplied `cartId` is honoured only
 * when it is that cart. A created order redirects to its confirmation page.
 * When the cart was already completed (a double submit or a retry), the
 * completion is asked once more: Medusa resolves a cart that has an order to
 * that order, so the shopper lands on its confirmation; if it still can't be
 * found the result is `cart_completed`.
 *
 * Without a cookie cart (a second tab, or a retry after the order cleared the
 * cookie) a supplied `cartId` is looked up: only when that cart is already
 * completed does the shopper go to its order. A cart that is not completed is
 * never completed here; the result is `cart_expired`.
 */
export async function placeOrderAction(
  cartId?: string
): Promise<ActionResult> {
  let id: string | undefined
  try {
    id = await getCartId()
  } catch (error) {
    return failFrom("place order", error)
  }
  if (!id) {
    if (!cartId || typeof cartId !== "string") {
      return fail("cart_expired")
    }
    let found: Awaited<ReturnType<typeof orderOfCompletedCart>>
    try {
      found = await orderOfCompletedCart(cartId)
    } catch (error) {
      return failFrom("place order", error)
    }
    if (!found.completed) {
      return fail("cart_expired")
    }
    if (!found.orderId) {
      return fail("cart_completed")
    }
    // Outside any try/catch so NEXT_REDIRECT propagates.
    redirect(orderConfirmedPath(found.orderId))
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
    // Medusa's rejection text embeds the shopper's code, so its words can't be
    // trusted for classification: anything but a lost connection is an
    // invalid code.
    return failFrom("apply promotion", error, (code, err) =>
      isNoResponseNetworkFailure(code, err) ? "network" : "discount_invalid"
    )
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

/**
 * Starts (or switches to) a card payment session. Only Stripe-like providers
 * are accepted: a session with the system default provider would let the
 * cart complete without anyone being charged.
 */
export async function startPaymentAction(
  providerId: string
): Promise<ActionResult> {
  if (!isStripeLike(providerId)) {
    return fail("payment_unavailable")
  }
  try {
    const cart = await retrieveCart(undefined, "id,*payment_collection")
    if (!cart) {
      return fail("cart_expired")
    }
    // Cards only: a Stripe session without payment_method_types would offer
    // every method enabled in the dashboard, including delayed ones (bank
    // debits, buy now pay later) that let an order through before the money
    // arrives.
    await initiatePaymentSession(cart, {
      provider_id: providerId,
      data: { payment_method_types: ["card"] },
    })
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

/** Adds a variant to the shopper's cart (creating the cart when needed). */
export async function addLineAction({
  variantId,
  quantity,
  countryCode,
}: {
  variantId: string
  quantity: number
  countryCode: string
}): Promise<ActionResult> {
  try {
    await addToCart({ variantId, quantity, countryCode })
    return { ok: true }
  } catch (error) {
    return failFrom("add line", error)
  }
}
