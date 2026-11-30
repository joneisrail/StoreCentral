export type CheckoutErrorCode =
  | "card_declined"
  | "authentication_failed"
  | "card_expired"
  | "incorrect_details"
  | "insufficient_stock"
  | "shipping_unavailable"
  | "discount_invalid"
  | "discount_expired"
  | "cart_expired"
  | "cart_completed"
  | "payment_unavailable"
  | "payment_processing"
  | "order_failed"
  | "network"
  | "unknown"

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; code: CheckoutErrorCode; error: string }

/** The only texts a checkout failure ever shows. No input is echoed. */
export const CHECKOUT_ERROR_MESSAGES: Record<CheckoutErrorCode, string> = {
  card_declined: "Your card was declined. Please try another card.",
  authentication_failed:
    "We couldn't verify your payment. Please try again or use another card.",
  card_expired: "Your card has expired. Please use another card.",
  incorrect_details:
    "Some card details are incorrect. Please check them and try again.",
  insufficient_stock:
    "Some items in your cart are no longer available in the quantity you chose. Please update your cart.",
  shipping_unavailable:
    "That shipping option isn't available for your address. Please choose another.",
  discount_invalid: "That discount code isn't valid.",
  discount_expired: "That discount code has expired.",
  cart_expired: "Your cart has expired. Please start a new one.",
  cart_completed: "This order has already been placed.",
  payment_unavailable:
    "Card payments are not available right now. Please try again later.",
  payment_processing:
    "Your payment is processing. Please wait a moment before trying again.",
  order_failed:
    "We couldn't complete your order. If you were charged, please contact us before trying again.",
  network: "We couldn't reach the store. Check your connection and try again.",
  unknown: "Something went wrong. Please try again.",
}

// Stripe `code` / `decline_code` values (stripe-js confirm errors and API errors).
const STRIPE_CODES: Record<string, CheckoutErrorCode> = {
  card_declined: "card_declined",
  generic_decline: "card_declined",
  insufficient_funds: "card_declined",
  lost_card: "card_declined",
  stolen_card: "card_declined",
  expired_card: "card_expired",
  incorrect_cvc: "incorrect_details",
  incorrect_number: "incorrect_details",
  invalid_cvc: "incorrect_details",
  invalid_number: "incorrect_details",
  invalid_expiry_month: "incorrect_details",
  invalid_expiry_year: "incorrect_details",
  invalid_expiry_month_past: "incorrect_details",
  invalid_expiry_year_past: "incorrect_details",
  incomplete_number: "incorrect_details",
  incomplete_cvc: "incorrect_details",
  incomplete_expiry: "incorrect_details",
  incomplete_zip: "incorrect_details",
  authentication_required: "authentication_failed",
  payment_intent_authentication_failure: "authentication_failed",
  payment_intent_action_required: "authentication_failed",
}

const stripeCode = (value: unknown): CheckoutErrorCode | undefined => {
  if (typeof value !== "string") {
    return undefined
  }
  if (Object.prototype.hasOwnProperty.call(STRIPE_CODES, value)) {
    return STRIPE_CODES[value]
  }
  return value.startsWith("invalid_expiry_") ? "incorrect_details" : undefined
}

type Facts = {
  status?: number
  types: string[]
  codes: string[]
  message: string
  name: string
  noResponse: boolean
}

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : undefined

const str = (value: unknown) => (typeof value === "string" ? value : "")

const collectFacts = (layers: Record<string, unknown>[]): Facts => {
  const facts: Facts = {
    types: [],
    codes: [],
    message: "",
    name: "",
    noResponse: false,
  }
  for (const layer of layers) {
    const response = asRecord(layer.response)
    const body = asRecord(response?.data)
    const status =
      typeof layer.status === "number"
        ? layer.status
        : typeof response?.status === "number"
          ? response.status
          : undefined
    facts.status ??= status
    for (const t of [layer.medusaType, layer.type, body?.type]) {
      if (typeof t === "string") facts.types.push(t.toLowerCase())
    }
    for (const c of [layer.medusaCode, layer.code, body?.code]) {
      if (typeof c === "string") facts.codes.push(c.toLowerCase())
    }
    facts.message ||= str(layer.message) || str(body?.message)
    facts.name ||= str(layer.name)
    if (
      layer.noResponse === true ||
      (layer.request !== undefined && !response && status === undefined)
    ) {
      facts.noResponse = true
    }
  }
  return facts
}

const NETWORK =
  /fetch failed|network|econnrefused|econnreset|enotfound|etimedout|socket hang up|timed? ?out|abort|no response received/
const COMPLETED = /already (been )?completed|cart is completed|already being completed/
// cart.ts throws these itself when the cart cookie is gone.
const NO_CART = /no existing cart|missing cart id/
const DECLINED = /card (was|has been) declined|insufficient funds/
const CARD_EXPIRED = /card (has )?expired|expired card/
// Inventory wording only: "stock location" configuration errors must not match.
const STOCK =
  /inventory|out of stock|not enough (stock|inventory|quantity|items?|units?)|insufficient (stock|inventory|quantity)|(stock|inventory) (is )?(insufficient|not enough)/
// Medusa embeds the shopper's code in these messages ("The promotion code
// TIMEOUT20 is invalid"), so they are matched first and as a whole sentence:
// words inside the code must never trigger another rule.
const PROMO_CODE_INVALID =
  /promotion code .* (is invalid|not found|was not found|does not exist)\.?$/
const PROMO_CODE_EXPIRED =
  /promotion code .* (has expired|is expired|is not active|is inactive|has ended|is no longer active)\.?$/
const DISCOUNT = /promotion|discount|promo ?code|coupon/
const DISCOUNT_EXPIRED = /expired|not active|inactive|ended|no longer/
const SHIPPING =
  /shipping (option|method|profile)|no shipping|fulfillment|service location|cannot be shipped/
const PAYMENT = /payment (session|provider|collection)|no payment method/
const PAYMENT_AUTH = /payment authori[sz]ation|requires? (more|action)/

const classify = (input: unknown): CheckoutErrorCode => {
  const outer = asRecord(input)
  if (!outer) {
    return "unknown"
  }
  // stripe-js returns `{ error: {...} }`; Medusa's complete-cart returns
  // `{ type: "cart", error: {...} }`. Look at the wrapped error first.
  const inner = asRecord(outer.error)
  const layers = inner ? [inner, outer] : [outer]

  for (const layer of layers) {
    const fromStripe = stripeCode(layer.decline_code) ?? stripeCode(layer.code)
    if (fromStripe) {
      return fromStripe
    }
  }

  const facts = collectFacts(layers)
  const message = facts.message.toLowerCase()

  if (PROMO_CODE_INVALID.test(message)) return "discount_invalid"
  if (PROMO_CODE_EXPIRED.test(message)) return "discount_expired"
  if (
    facts.noResponse ||
    facts.name === "AbortError" ||
    NETWORK.test(message)
  ) {
    return "network"
  }
  if (COMPLETED.test(message)) return "cart_completed"
  if (NO_CART.test(message)) return "cart_expired"
  if (DECLINED.test(message)) return "card_declined"
  if (CARD_EXPIRED.test(message)) return "card_expired"
  if (
    facts.codes.includes("insufficient_inventory") ||
    STOCK.test(message)
  ) {
    return "insufficient_stock"
  }
  if (DISCOUNT.test(message)) {
    return DISCOUNT_EXPIRED.test(message) ? "discount_expired" : "discount_invalid"
  }
  if (SHIPPING.test(message)) return "shipping_unavailable"
  if (
    facts.types.includes("payment_authorization_error") ||
    facts.types.includes("payment_requires_more_error") ||
    PAYMENT_AUTH.test(message)
  ) {
    return "authentication_failed"
  }
  if (PAYMENT.test(message)) return "payment_unavailable"
  if (facts.status === 409 || facts.types.includes("conflict")) {
    return "cart_completed"
  }
  if (facts.status === 404) return "cart_expired"
  return "unknown"
}

/**
 * Maps any checkout failure (a Medusa error from `medusaError`, a js-sdk
 * FetchError, a Stripe error or a network failure) to a fixed code and text.
 * The returned message is always one of `CHECKOUT_ERROR_MESSAGES`, so no raw
 * backend, Stripe or user-supplied text ever reaches the page.
 */
export function mapCheckoutError(input: unknown): {
  code: CheckoutErrorCode
  message: string
} {
  let code: CheckoutErrorCode
  try {
    code = classify(input)
  } catch {
    code = "unknown"
  }
  return { code, message: CHECKOUT_ERROR_MESSAGES[code] }
}
