// @vitest-environment jsdom
import type { HttpTypes } from "@medusajs/types"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render } from "../../../../test/render"

const h = vi.hoisted(() => ({
  placeOrderAction: vi.fn(),
  startPaymentAction: vi.fn(),
  confirmPayment: vi.fn(),
  push: vi.fn(),
}))

vi.mock("@lib/data/checkout-actions", () => ({
  placeOrderAction: h.placeOrderAction,
  startPaymentAction: h.startPaymentAction,
}))

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams({ step: "review" }),
  useRouter: () => ({ push: h.push }),
  usePathname: () => "/us/checkout",
}))

vi.mock("@stripe/stripe-js", () => ({
  loadStripe: vi.fn(() => Promise.resolve({})),
}))

vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: () => null,
  useStripe: () => ({ confirmPayment: h.confirmPayment }),
  useElements: () => ({}),
}))

import { StripeContext } from "../payment-wrapper/stripe-wrapper"
import Review from "../review"
import PaymentButton from "./index"

beforeEach(() => {
  h.placeOrderAction.mockReset()
  h.startPaymentAction.mockReset()
  h.confirmPayment.mockReset()
  h.push.mockReset()
})

afterEach(cleanup)

const session = (provider_id: string) =>
  ({
    id: "ps_1",
    provider_id,
    status: "pending",
    data: { client_secret: "cs_fake" },
  }) as unknown as HttpTypes.StorePaymentSession

const cartWith = (providerId = "pp_stripe_stripe"): HttpTypes.StoreCart =>
  ({
    id: "cart_1",
    email: "a@b.test",
    total: 1000,
    shipping_address: { first_name: "A", last_name: "B" },
    billing_address: { first_name: "A", last_name: "B", country_code: "us" },
    shipping_methods: [{ id: "sm_1" }],
    payment_collection: {
      id: "pc_1",
      payment_sessions: [session(providerId)],
    },
  }) as unknown as HttpTypes.StoreCart

const renderReview = (cart = cartWith()) =>
  render(
    <StripeContext.Provider value={true}>
      <Review cart={cart} />
    </StripeContext.Provider>
  )

const button = () =>
  document.querySelector(
    '[data-testid="submit-order-button"]'
  ) as HTMLButtonElement | null

const errorText = () =>
  document.querySelector('[data-testid="stripe-payment-error-message"]')
    ?.textContent ?? null

const flush = async () => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

const never = () => new Promise(() => {})

describe("PaymentButton", () => {
  it("places no order for a pp_system_default session", async () => {
    render(
      <StripeContext.Provider value={true}>
        <PaymentButton cart={cartWith("pp_system_default")} data-testid="submit-order-button" />
      </StripeContext.Provider>
    )
    expect(button()).toBeNull()
    const fallback = document.querySelector("button") as HTMLButtonElement
    expect(fallback.disabled).toBe(true)
    await act(async () => {
      fallback.click()
    })
    expect(h.placeOrderAction).not.toHaveBeenCalled()
    expect(h.confirmPayment).not.toHaveBeenCalled()
  })

  it("renders no enabled place-order button without a Stripe context", () => {
    render(
      <PaymentButton cart={cartWith()} data-testid="submit-order-button" />
    )
    expect(button()).toBeNull()
    expect((document.querySelector("button") as HTMLButtonElement).disabled).toBe(
      true
    )
  })

  it("is disabled after the first click and a second click in the same tick does nothing", async () => {
    h.confirmPayment.mockResolvedValue({
      paymentIntent: { status: "succeeded" },
    })
    h.placeOrderAction.mockImplementation(never)
    renderReview()
    const b = button()!
    expect(b.disabled).toBe(false)

    await act(async () => {
      b.click()
      b.click()
    })
    await flush()

    expect(h.confirmPayment).toHaveBeenCalledTimes(1)
    expect(h.placeOrderAction).toHaveBeenCalledTimes(1)
    expect(button()!.disabled).toBe(true)

    await act(async () => {
      button()!.click()
    })
    expect(h.placeOrderAction).toHaveBeenCalledTimes(1)
  })

  it("a Stripe card_declined shows the mapped text, never Stripe's message, and re-enables", async () => {
    h.confirmPayment.mockResolvedValue({
      error: {
        type: "card_error",
        code: "card_declined",
        decline_code: "generic_decline",
        message: "RAW-STRIPE-MESSAGE do not show",
      },
    })
    renderReview()
    await act(async () => {
      button()!.click()
    })
    await flush()

    expect(errorText()).toBe(CHECKOUT_ERROR_MESSAGES.card_declined)
    expect(document.body.textContent).not.toContain("RAW-STRIPE-MESSAGE")
    expect(button()!.disabled).toBe(false)
    expect(h.placeOrderAction).not.toHaveBeenCalled()
    expect(h.push).not.toHaveBeenCalled()
  })

  it("a thrown Stripe confirm shows fixed text and re-enables", async () => {
    h.confirmPayment.mockRejectedValue(new Error("RAW-THROWN"))
    renderReview()
    await act(async () => {
      button()!.click()
    })
    await flush()
    expect(Object.values(CHECKOUT_ERROR_MESSAGES)).toContain(errorText())
    expect(document.body.textContent).not.toContain("RAW-THROWN")
    expect(button()!.disabled).toBe(false)
  })

  it("the review step shows the mapped insufficient_stock text and re-enables the button", async () => {
    h.confirmPayment.mockResolvedValue({
      paymentIntent: { status: "requires_capture" },
    })
    h.placeOrderAction.mockResolvedValue({
      ok: false,
      code: "insufficient_stock",
      error: CHECKOUT_ERROR_MESSAGES.insufficient_stock,
    })
    renderReview()
    await act(async () => {
      button()!.click()
    })
    await flush()

    expect(h.placeOrderAction).toHaveBeenCalledWith("cart_1")
    expect(errorText()).toBe(CHECKOUT_ERROR_MESSAGES.insufficient_stock)
    expect(button()!.disabled).toBe(false)
    expect(h.push).not.toHaveBeenCalled()
  })

  it("a thrown placeOrderAction shows fixed text, never its message", async () => {
    h.confirmPayment.mockResolvedValue({
      paymentIntent: { status: "succeeded" },
    })
    h.placeOrderAction.mockRejectedValue(new Error("RAW-ACTION-ERROR"))
    renderReview()
    await act(async () => {
      button()!.click()
    })
    await flush()
    expect(Object.values(CHECKOUT_ERROR_MESSAGES)).toContain(errorText())
    expect(document.body.textContent).not.toContain("RAW-ACTION-ERROR")
    expect(button()!.disabled).toBe(false)
  })

  it("completes the order when Stripe reports an already-succeeded intent inside the error", async () => {
    h.confirmPayment.mockResolvedValue({
      error: {
        code: "payment_intent_unexpected_state",
        message: "RAW",
        payment_intent: { status: "succeeded" },
      },
    })
    h.placeOrderAction.mockImplementation(never)
    renderReview()
    await act(async () => {
      button()!.click()
    })
    await flush()
    expect(h.placeOrderAction).toHaveBeenCalledTimes(1)
    expect(errorText()).toBeNull()
  })
})

describe("PaymentButton with an unpaid intent status", () => {
  const confirmWith = async (status: string) => {
    h.confirmPayment.mockResolvedValue({
      paymentIntent: { status, last_payment_error: { message: "RAW-PI" } },
    })
    renderReview()
    await act(async () => {
      button()!.click()
    })
    await flush()
  }

  it("processing shows the processing text and keeps the button locked", async () => {
    await confirmWith("processing")
    expect(errorText()).toBe(
      "Your payment is processing. Please wait a moment before trying again."
    )
    expect(errorText()).toBe(CHECKOUT_ERROR_MESSAGES.payment_processing)
    expect(button()!.disabled).toBe(true)
    await act(async () => {
      button()!.click()
    })
    expect(h.confirmPayment).toHaveBeenCalledTimes(1)
    expect(h.placeOrderAction).not.toHaveBeenCalled()
  })

  it.each([
    ["requires_payment_method", "card_declined"],
    ["requires_action", "authentication_failed"],
    ["requires_confirmation", "unknown"],
    ["canceled", "unknown"],
  ] as const)("%s shows the %s text and re-enables", async (status, code) => {
    await confirmWith(status)
    expect(errorText()).toBe(CHECKOUT_ERROR_MESSAGES[code])
    expect(document.body.textContent).not.toContain("RAW-PI")
    expect(button()!.disabled).toBe(false)
    expect(h.placeOrderAction).not.toHaveBeenCalled()
  })
})
