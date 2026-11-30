// @vitest-environment jsdom
import type { HttpTypes } from "@medusajs/types"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { act, cleanup, render } from "../../../../test/render"

const h = vi.hoisted(() => {
  // The publishable key is read once when the Stripe config module loads.
  process.env.NEXT_PUBLIC_STRIPE_KEY = "pk_test_fake"
  return {
    startPaymentAction: vi.fn(),
    placeOrderAction: vi.fn(),
    push: vi.fn(),
    step: "payment",
    params: {} as Record<string, string>,
  }
})

vi.mock("@lib/data/checkout-actions", () => ({
  startPaymentAction: h.startPaymentAction,
  placeOrderAction: h.placeOrderAction,
}))

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams({ step: h.step, ...h.params }),
  useRouter: () => ({ push: h.push }),
  usePathname: () => "/us/checkout",
}))

vi.mock("@stripe/stripe-js", () => ({
  loadStripe: vi.fn(() => Promise.resolve({})),
}))

vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: () => <div data-testid="fake-payment-element" />,
  useStripe: () => ({ confirmPayment: vi.fn() }),
  useElements: () => ({}),
}))

// The icons package renders with the hoisted React copy.
vi.mock("@medusajs/icons", () => ({
  CheckCircleSolid: () => <svg aria-hidden="true" />,
  CreditCard: () => <svg aria-hidden="true" />,
}))

vi.mock("@modules/common/icons/bancontact", () => ({ default: () => null }))
vi.mock("@modules/common/icons/ideal", () => ({ default: () => null }))
vi.mock("@modules/common/icons/paypal", () => ({ default: () => null }))

import StripeWrapper, { StripeContext } from "../payment-wrapper/stripe-wrapper"
import Payment from "./index"

beforeAll(() => {
  class RO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  ;(globalThis as unknown as { ResizeObserver?: unknown }).ResizeObserver ??= RO
  ;(Element.prototype as unknown as { getAnimations?: unknown }).getAnimations ??=
    () => []
})

beforeEach(() => {
  h.step = "payment"
  h.params = {}
  h.startPaymentAction.mockReset()
  h.placeOrderAction.mockReset()
  h.push.mockReset()
})

afterEach(cleanup)

const baseCart = (
  sessions: Partial<HttpTypes.StorePaymentSession>[] = []
): HttpTypes.StoreCart =>
  ({
    id: "cart_1",
    email: "a@b.test",
    total: 1000,
    shipping_methods: [{ id: "sm_1" }],
    payment_collection: { id: "pc_1", payment_sessions: sessions },
  }) as unknown as HttpTypes.StoreCart

const stripeSession = {
  id: "ps_1",
  provider_id: "pp_stripe_stripe",
  status: "pending",
  data: { client_secret: "cs_fake" },
} as unknown as HttpTypes.StorePaymentSession

const flush = async () => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

const q = (testId: string) =>
  document.querySelector(`[data-testid="${testId}"]`) as HTMLElement | null

describe("Payment step", () => {
  it("with only pp_system_default shows the unavailable text and nothing to choose or submit", () => {
    render(
      <Payment
        cart={baseCart()}
        availablePaymentMethods={[{ id: "pp_system_default" }]}
      />
    )

    const unavailable = q("payment-unavailable")
    expect(unavailable?.textContent).toBe(
      "Card payments are not available right now. Please try again later."
    )
    expect(unavailable?.textContent).toBe(
      CHECKOUT_ERROR_MESSAGES.payment_unavailable
    )
    expect(document.querySelector('[role="radio"]')).toBeNull()
    expect(document.body.textContent).not.toContain("Manual Payment")
    expect(document.body.textContent).not.toContain("For testing purposes")
    expect(q("submit-payment-button")).toBeNull()
  })

  it("with no providers at all shows the unavailable text", () => {
    render(<Payment cart={baseCart()} availablePaymentMethods={[]} />)
    expect(q("payment-unavailable")).not.toBeNull()
    expect(q("submit-payment-button")).toBeNull()
  })

  it("ignores a stale pending pp_system_default session", () => {
    h.step = "review"
    render(
      <Payment
        cart={baseCart([
          {
            id: "ps_sys",
            provider_id: "pp_system_default",
            status: "pending",
          } as HttpTypes.StorePaymentSession,
        ])}
        availablePaymentMethods={[{ id: "pp_system_default" }]}
      />
    )
    // Not marked as ready: no edit button, no summary of a manual payment.
    expect(q("edit-payment-button")).toBeNull()
    expect(q("payment-method-summary")).toBeNull()
  })

  it("offers only the Stripe provider when the region also lists manual and PayPal", () => {
    render(
      <Payment
        cart={baseCart()}
        availablePaymentMethods={[
          { id: "pp_paypal_paypal" },
          { id: "pp_stripe_stripe" },
          { id: "pp_system_default" },
        ]}
      />
    )
    const radios = document.querySelectorAll('[data-testid="radio-button"]')
    expect(radios).toHaveLength(1)
    expect(document.body.textContent).toContain("Credit card")
    expect(document.body.textContent).not.toContain("Manual Payment")
    expect(document.body.textContent).not.toContain("PayPal")
    expect(q("payment-unavailable")).toBeNull()
  })

  it("with a Stripe session shows the card form", () => {
    render(
      <StripeContext.Provider value={true}>
        <Payment
          cart={baseCart([stripeSession])}
          availablePaymentMethods={[{ id: "pp_stripe_stripe" }]}
        />
      </StripeContext.Provider>
    )
    expect(q("fake-payment-element")).not.toBeNull()
    expect(q("payment-unavailable")).toBeNull()
  })

  it("starts the Stripe session through startPaymentAction when the card option is chosen", async () => {
    h.startPaymentAction.mockResolvedValue({ ok: true })
    render(
      <Payment
        cart={baseCart()}
        availablePaymentMethods={[{ id: "pp_stripe_stripe" }]}
      />
    )
    await act(async () => {
      ;(document.querySelector('[role="radio"]') as HTMLElement).click()
    })
    await flush()
    expect(h.startPaymentAction).toHaveBeenCalledTimes(1)
    expect(h.startPaymentAction).toHaveBeenCalledWith("pp_stripe_stripe")
    expect(q("payment-method-error-message")).toBeNull()
  })

  it("a startPaymentAction failure shows the mapped text and keeps the step open", async () => {
    h.startPaymentAction.mockResolvedValue({
      ok: false,
      code: "payment_unavailable",
      error: CHECKOUT_ERROR_MESSAGES.payment_unavailable,
    })
    render(
      <Payment
        cart={baseCart()}
        availablePaymentMethods={[{ id: "pp_stripe_stripe" }]}
      />
    )
    await act(async () => {
      ;(document.querySelector('[role="radio"]') as HTMLElement).click()
    })
    await flush()
    expect(q("payment-method-error-message")?.textContent).toBe(
      CHECKOUT_ERROR_MESSAGES.payment_unavailable
    )
    expect(q("submit-payment-button")).not.toBeNull()
    expect(h.push).not.toHaveBeenCalled()
  })

  it("a thrown startPaymentAction error never escapes and shows fixed text, not its message", async () => {
    h.startPaymentAction.mockRejectedValue(new Error("RAW-SECRET-DETAIL"))
    render(
      <Payment
        cart={baseCart()}
        availablePaymentMethods={[{ id: "pp_stripe_stripe" }]}
      />
    )
    await act(async () => {
      ;(document.querySelector('[role="radio"]') as HTMLElement).click()
    })
    await flush()
    const message = q("payment-method-error-message")?.textContent ?? ""
    expect(Object.values(CHECKOUT_ERROR_MESSAGES)).toContain(message)
    expect(document.body.textContent).not.toContain("RAW-SECRET-DETAIL")
  })
})

describe("Payment step when the Stripe session has no client secret", () => {
  it("shows the unavailable text instead of a skeleton and keeps submit disabled", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const noSecret = { ...stripeSession, data: {} } as HttpTypes.StorePaymentSession
    render(
      <StripeWrapper
        paymentSession={noSecret}
        stripeKey="pk_test_fake"
        stripePromise={Promise.resolve(null)}
      >
        <Payment
          cart={baseCart([noSecret])}
          availablePaymentMethods={[{ id: "pp_stripe_stripe" }]}
        />
      </StripeWrapper>
    )
    expect(q("payment-element-unavailable")?.textContent).toBe(
      CHECKOUT_ERROR_MESSAGES.payment_unavailable
    )
    expect(q("fake-payment-element")).toBeNull()
    expect((q("submit-payment-button") as HTMLButtonElement).disabled).toBe(true)
  })
})

describe("Payment step after a failed Stripe redirect", () => {
  it("shows the authentication_failed text while the step is open", async () => {
    h.params = {
      redirect_status: "failed",
      payment_intent: "pi_1",
      payment_intent_client_secret: "pi_1_secret",
    }
    render(
      <Payment
        cart={baseCart([stripeSession])}
        availablePaymentMethods={[{ id: "pp_stripe_stripe" }]}
      />
    )
    await flush()
    expect(q("payment-method-error-message")?.textContent).toBe(
      CHECKOUT_ERROR_MESSAGES.authentication_failed
    )
    expect(document.body.textContent).not.toContain("pi_1_secret")
  })

  it("shows the payment_processing text for a processing return", async () => {
    h.params = { redirect_status: "processing" }
    render(
      <Payment
        cart={baseCart([stripeSession])}
        availablePaymentMethods={[{ id: "pp_stripe_stripe" }]}
      />
    )
    await flush()
    expect(q("payment-method-error-message")?.textContent).toBe(
      CHECKOUT_ERROR_MESSAGES.payment_processing
    )
  })

  it("shows nothing for another redirect status", async () => {
    h.params = { redirect_status: "succeeded" }
    render(
      <Payment
        cart={baseCart([stripeSession])}
        availablePaymentMethods={[{ id: "pp_stripe_stripe" }]}
      />
    )
    await flush()
    expect(q("payment-method-error-message")).toBeNull()
  })
})

describe("Payment step without a publishable key", () => {
  it("shows the unavailable text even when the region lists Stripe", async () => {
    cleanup()
    vi.resetModules()
    const saved = process.env.NEXT_PUBLIC_STRIPE_KEY
    delete process.env.NEXT_PUBLIC_STRIPE_KEY
    delete process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY
    try {
      const { default: FreshPayment } = await import("./index")
      render(
        <FreshPayment
          cart={baseCart()}
          availablePaymentMethods={[{ id: "pp_stripe_stripe" }]}
        />
      )
      expect(q("payment-unavailable")).not.toBeNull()
      expect(document.querySelector('[role="radio"]')).toBeNull()
    } finally {
      process.env.NEXT_PUBLIC_STRIPE_KEY = saved
    }
  })
})
