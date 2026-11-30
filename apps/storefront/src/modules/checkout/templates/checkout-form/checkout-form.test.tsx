// @vitest-environment jsdom
import type { ReactElement } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

vi.mock("@lib/data/fulfillment", () => ({ listCartShippingMethods: vi.fn() }))
vi.mock("@lib/data/payment", () => ({ listCartPaymentMethods: vi.fn() }))
vi.mock("@modules/checkout/components/addresses", () => ({
  default: () => <div data-testid="addresses" />,
}))
vi.mock("@modules/checkout/components/shipping", () => ({
  default: ({ availableShippingMethods }: { availableShippingMethods: unknown[] }) => (
    <div data-testid="shipping">{availableShippingMethods.length}</div>
  ),
}))
vi.mock("@modules/checkout/components/payment", () => ({
  default: ({ availablePaymentMethods }: { availablePaymentMethods: { id: string }[] }) => (
    <div data-testid="payment">
      {JSON.stringify(availablePaymentMethods.map((p) => p.id))}
    </div>
  ),
}))
vi.mock("@modules/checkout/components/review", () => ({
  default: () => <div data-testid="review" />,
}))

import { listCartShippingMethods } from "@lib/data/fulfillment"
import { listCartPaymentMethods } from "@lib/data/payment"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import CheckoutForm from "./index"

const cart = { id: "cart_1", region: { id: "reg_1" } } as never

const q = (id: string) =>
  document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

const renderForm = async () => {
  const element = (await CheckoutForm({ cart, customer: null })) as ReactElement
  render(element)
}

beforeEach(() => {
  vi.mocked(listCartShippingMethods).mockResolvedValue([{ id: "so_1" }] as never)
  vi.mocked(listCartPaymentMethods).mockResolvedValue([
    { id: "pp_stripe_stripe" },
  ] as never)
})

afterEach(cleanup)

describe("CheckoutForm", () => {
  it("renders every step when both lists load", async () => {
    await renderForm()
    expect(q("shipping")?.textContent).toBe("1")
    expect(q("payment")?.textContent).toBe('["pp_stripe_stripe"]')
    expect(q("review")).not.toBeNull()
  })

  it("renders the payment step with no providers when the payment list fails", async () => {
    vi.mocked(listCartPaymentMethods).mockResolvedValue(null)
    await renderForm()
    expect(q("payment")?.textContent).toBe("[]")
    expect(q("addresses")).not.toBeNull()
  })

  it("renders fixed shipping text when the shipping list fails", async () => {
    vi.mocked(listCartShippingMethods).mockResolvedValue(null)
    await renderForm()
    expect(q("shipping")).toBeNull()
    expect(q("shipping-unavailable")?.textContent).toBe(
      CHECKOUT_ERROR_MESSAGES.shipping_unavailable
    )
    expect(q("addresses")).not.toBeNull()
  })
})
