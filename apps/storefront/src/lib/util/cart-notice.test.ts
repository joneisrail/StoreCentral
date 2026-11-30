import { describe, expect, it } from "vitest"
import { CHECKOUT_ERROR_MESSAGES } from "./checkout-errors"
import { cartNoticeFor } from "./cart-notice"

describe("cartNoticeFor", () => {
  it("maps payment_failed to the authentication text", () => {
    expect(cartNoticeFor("payment_failed")).toBe(
      CHECKOUT_ERROR_MESSAGES.authentication_failed
    )
  })

  it("maps order_failed to the order_failed text", () => {
    expect(cartNoticeFor("order_failed")).toBe(
      "We couldn't complete your order. If you were charged, please contact us before trying again."
    )
    expect(cartNoticeFor("order_failed")).toBe(
      CHECKOUT_ERROR_MESSAGES.order_failed
    )
  })

  it("shows nothing for absent, unknown or non-string values and never echoes them", () => {
    for (const value of [
      undefined,
      "",
      "unknown",
      "<script>alert(1)</script>",
      "PAYMENT_FAILED",
      "toString",
      "__proto__",
      ["payment_failed"],
      42,
    ]) {
      expect(cartNoticeFor(value)).toBeNull()
    }
  })
})
