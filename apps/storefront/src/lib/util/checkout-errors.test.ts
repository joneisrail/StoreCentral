import { describe, expect, it } from "vitest"

import medusaError from "./medusa-error"
import { CHECKOUT_ERROR_MESSAGES, mapCheckoutError } from "./checkout-errors"

const codeOf = (input: unknown) => mapCheckoutError(input).code

// What a server action sees after cart.ts ran the SDK error through medusaError.
const viaMedusaError = (input: unknown): unknown => {
  try {
    medusaError(input)
  } catch (error) {
    return error
  }
  throw new Error("medusaError did not throw")
}

describe("mapCheckoutError: Stripe", () => {
  it.each([
    ["card_declined", "card_declined"],
    ["generic_decline", "card_declined"],
    ["insufficient_funds", "card_declined"],
    ["lost_card", "card_declined"],
    ["stolen_card", "card_declined"],
    ["expired_card", "card_expired"],
    ["incorrect_cvc", "incorrect_details"],
    ["incorrect_number", "incorrect_details"],
    ["invalid_cvc", "incorrect_details"],
    ["invalid_number", "incorrect_details"],
    ["invalid_expiry_month", "incorrect_details"],
    ["invalid_expiry_year", "incorrect_details"],
    ["authentication_required", "authentication_failed"],
    ["payment_intent_authentication_failure", "authentication_failed"],
    ["payment_intent_action_required", "authentication_failed"],
  ])("maps code %s to %s (bare and wrapped)", (stripeCode, expected) => {
    expect(
      codeOf({ code: stripeCode, type: "card_error", message: "x" })
    ).toBe(expected)
    expect(
      codeOf({ error: { code: stripeCode, type: "card_error", message: "x" } })
    ).toBe(expected)
  })

  it.each([
    "invalid_expiry_month_past",
    "invalid_expiry_year_past",
    "invalid_expiry_anything",
    "incomplete_number",
    "incomplete_cvc",
    "incomplete_expiry",
    "incomplete_zip",
  ])("maps card field code %s to incorrect_details", (stripeCode) => {
    expect(codeOf({ error: { code: stripeCode, type: "validation_error" } })).toBe(
      "incorrect_details"
    )
  })

  it("leaves other invalid_* codes unknown", () => {
    expect(codeOf({ error: { code: "invalid_charge_amount", type: "invalid_request_error" } })).toBe(
      "unknown"
    )
    expect(codeOf({ code: "invalid_request" })).toBe("unknown")
  })

  it("prefers decline_code over the generic card_declined code", () => {
    expect(
      codeOf({
        error: {
          type: "card_error",
          code: "card_declined",
          decline_code: "expired_card",
        },
      })
    ).toBe("card_expired")
    expect(
      codeOf({
        error: {
          type: "card_error",
          code: "card_declined",
          decline_code: "insufficient_funds",
        },
      })
    ).toBe("card_declined")
  })

  it("never shows Stripe's own message", () => {
    const result = mapCheckoutError({
      error: { code: "card_declined", message: "Your card has insufficient funds (pi_123)." },
    })
    expect(result.message).toBe(CHECKOUT_ERROR_MESSAGES.card_declined)
    expect(result.message).not.toContain("pi_123")
  })
})

describe("mapCheckoutError: Medusa", () => {
  it("maps inventory wording to insufficient_stock", () => {
    expect(
      codeOf(new Error("Variant variant_1 does not have the required inventory."))
    ).toBe("insufficient_stock")
    expect(codeOf(new Error("Item is out of stock."))).toBe("insufficient_stock")
    expect(codeOf(new Error("Not enough stock available."))).toBe(
      "insufficient_stock"
    )
    expect(
      codeOf(
        Object.assign(new Error("Some variant does not have the required inventory"), {
          status: 400,
          medusaType: "not_allowed",
        })
      )
    ).toBe("insufficient_stock")
    expect(codeOf({ status: 400, medusaCode: "insufficient_inventory" })).toBe(
      "insufficient_stock"
    )
  })

  it("maps promotion errors to discount codes", () => {
    expect(codeOf(new Error("The promotion code SAVE10 is invalid."))).toBe(
      "discount_invalid"
    )
    expect(codeOf(new Error("Promotion code not found."))).toBe(
      "discount_invalid"
    )
    expect(codeOf(new Error("Discount code has expired."))).toBe(
      "discount_expired"
    )
    expect(codeOf(new Error("The promotion is not active."))).toBe(
      "discount_expired"
    )
    expect(codeOf(new Error("Promotion campaign has ended."))).toBe(
      "discount_expired"
    )
  })

  it.each(["TIMEOUT20", "INSTOCK", "ABORT", "NOTENOUGH", "EXPIRED10", "DECLINED"])(
    "is not shadowed by words inside the promo code %s",
    (code) => {
      expect(codeOf(new Error(`The promotion code ${code} is invalid`))).toBe(
        "discount_invalid"
      )
      expect(
        codeOf(viaMedusaError({ status: 400, message: `The promotion code ${code} is invalid` }))
      ).toBe("discount_invalid")
      expect(codeOf(new Error(`Promotion code ${code} not found`))).toBe(
        "discount_invalid"
      )
    }
  )

  it("maps an expired promo code message before other keywords", () => {
    expect(codeOf(new Error("The promotion code TIMEOUT20 has expired."))).toBe(
      "discount_expired"
    )
    expect(codeOf(new Error("The promotion code INSTOCK is not active"))).toBe(
      "discount_expired"
    )
  })

  it("does not treat stock-location errors as insufficient stock", () => {
    expect(
      codeOf(new Error("Sales channel sc_1 is not associated with any stock location."))
    ).not.toBe("insufficient_stock")
    expect(codeOf(new Error("Stock location sloc_1 was not found"))).not.toBe(
      "insufficient_stock"
    )
  })

  it("maps fulfillment-provider errors to shipping, not payment", () => {
    expect(
      codeOf(new Error("Providers (manual_manual) are not enabled for the service location"))
    ).toBe("shipping_unavailable")
    expect(
      codeOf(new Error("Fulfillment provider manual_manual is not available."))
    ).toBe("shipping_unavailable")
    expect(codeOf(new Error("Provider is not enabled."))).not.toBe(
      "payment_unavailable"
    )
  })

  it("maps insufficient inventory wording", () => {
    expect(codeOf(new Error("Insufficient inventory for variant v_1."))).toBe(
      "insufficient_stock"
    )
    expect(codeOf(new Error("Insufficient stock."))).toBe("insufficient_stock")
  })

  it("maps cart status codes", () => {
    expect(codeOf({ status: 404, message: "Cart with id: cart_1 was not found" })).toBe(
      "cart_expired"
    )
    expect(
      codeOf({ status: 409, message: "Cart is already being completed by another request" })
    ).toBe("cart_completed")
    expect(codeOf(new Error("Cart cart_1 is already completed."))).toBe(
      "cart_completed"
    )
    expect(codeOf(new Error("Cart is completed"))).toBe("cart_completed")
    expect(codeOf(new Error("No existing cart found"))).toBe("cart_expired")
    expect(codeOf(new Error("Missing cart ID when deleting line item"))).toBe(
      "cart_expired"
    )
  })

  it("keeps status and type through medusaError", () => {
    expect(
      codeOf(
        viaMedusaError({
          response: { data: { message: "Not here", type: "not_found" }, status: 404 },
        })
      )
    ).toBe("cart_expired")
    expect(
      codeOf(viaMedusaError({ status: 409, statusText: "Conflict", message: "Conflict" }))
    ).toBe("cart_completed")
    expect(
      codeOf(
        viaMedusaError({
          response: {
            data: { message: "nope", type: "not_allowed", code: "insufficient_inventory" },
            status: 400,
          },
        })
      )
    ).toBe("insufficient_stock")
  })

  it("maps shipping errors", () => {
    expect(
      codeOf(new Error("Shipping option with id so_1 is not available for this cart."))
    ).toBe("shipping_unavailable")
    expect(codeOf(new Error("Invalid shipping method."))).toBe(
      "shipping_unavailable"
    )
    expect(codeOf(new Error("No shipping options found for the address."))).toBe(
      "shipping_unavailable"
    )
  })

  it("maps payment provider and session errors", () => {
    expect(codeOf(new Error("Payment session could not be created."))).toBe(
      "payment_unavailable"
    )
    expect(
      codeOf(new Error("Payment provider pp_stripe_stripe is not enabled in region."))
    ).toBe("payment_unavailable")
  })

  it("maps network failures", () => {
    expect(codeOf(new TypeError("fetch failed"))).toBe("network")
    expect(codeOf(new Error("fetch failed"))).toBe("network")
    expect(codeOf(new Error("connect ECONNREFUSED 127.0.0.1:9000"))).toBe(
      "network"
    )
    expect(codeOf(new Error("The operation timed out."))).toBe("network")
    expect(
      codeOf(Object.assign(new Error("This operation was aborted"), { name: "AbortError" }))
    ).toBe("network")
    expect(codeOf({ request: {} })).toBe("network")
    expect(codeOf(viaMedusaError({ request: { secret: "x" } }))).toBe("network")
    expect(codeOf(viaMedusaError(new TypeError("fetch failed")))).toBe("network")
  })

  it("does not treat every TypeError as a network failure", () => {
    expect(
      codeOf(new TypeError("Cannot read properties of undefined (reading 'id')"))
    ).toBe("unknown")
  })
})

describe("mapCheckoutError: hostile and empty input", () => {
  const hostile = "<script>alert(1)</script> sk_test_123"

  it.each([
    ["an object with a hostile message", { message: hostile }],
    ["an Error with a hostile message", new Error(hostile)],
    ["a string", hostile],
    ["null", null],
    ["undefined", undefined],
    ["a number", 42],
  ])("maps %s to unknown without echoing it", (_label, input) => {
    const result = mapCheckoutError(input)
    expect(result).toEqual({
      code: "unknown",
      message: "Something went wrong. Please try again.",
    })
    expect(result.message).not.toContain("script")
    expect(result.message).not.toContain("sk_test")
  })

  it("never echoes input for any code", () => {
    const result = mapCheckoutError({
      status: 400,
      message: `The promotion code ${hostile} is invalid`,
    })
    expect(result.code).toBe("discount_invalid")
    expect(result.message).toBe("That discount code isn't valid.")
  })
})

describe("CHECKOUT_ERROR_MESSAGES", () => {
  it("has the fixed texts", () => {
    expect(CHECKOUT_ERROR_MESSAGES).toEqual({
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
    })
  })
})
