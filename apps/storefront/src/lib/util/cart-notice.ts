import { CHECKOUT_ERROR_MESSAGES } from "./checkout-errors"

// `/api/payment-return` sends the shopper back to the cart with one of these
// fixed codes. The query value itself is never shown.
const NOTICES: Record<string, string> = {
  payment_failed: CHECKOUT_ERROR_MESSAGES.authentication_failed,
  order_failed: CHECKOUT_ERROR_MESSAGES.order_failed,
}

/** The fixed cart notice for a `?error=` value, or null for anything else. */
export function cartNoticeFor(value: unknown): string | null {
  if (typeof value !== "string") {
    return null
  }
  return Object.prototype.hasOwnProperty.call(NOTICES, value)
    ? NOTICES[value]
    : null
}
