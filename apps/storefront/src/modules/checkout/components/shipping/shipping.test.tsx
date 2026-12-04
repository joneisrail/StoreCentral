// @vitest-environment jsdom
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const h = vi.hoisted(() => ({
  setShippingMethodAction: vi.fn(),
  calculatePriceForShippingOption: vi.fn(),
  push: vi.fn(),
}))

vi.mock("@lib/data/checkout-actions", () => ({
  setShippingMethodAction: h.setShippingMethodAction,
}))
vi.mock("@lib/data/fulfillment", () => ({
  calculatePriceForShippingOption: h.calculatePriceForShippingOption,
}))
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams({ step: "delivery" }),
  useRouter: () => ({ push: h.push }),
  usePathname: () => "/us/checkout",
}))
// The icons package renders with the hoisted React copy.
vi.mock("@medusajs/icons", () => ({
  CheckCircleSolid: () => <svg aria-hidden="true" />,
  Loader: () => <svg aria-hidden="true" />,
}))

import Shipping from "./index"

const options = [
  { id: "so_std", name: "Standard", price_type: "flat", amount: 500 },
  { id: "so_exp", name: "Express", price_type: "flat", amount: 1500 },
] as never

const cart = {
  id: "cart_1",
  currency_code: "usd",
  shipping_methods: [
    { id: "sm_1", shipping_option_id: "so_std", name: "Standard", amount: 500 },
  ],
} as never

const option = (name: string) =>
  Array.from(
    document.querySelectorAll('[data-testid="delivery-option-radio"]')
  ).find((el) => el.textContent?.includes(name)) as HTMLElement
const isChecked = (name: string) =>
  option(name)
    .querySelector('[data-testid="radio-button"]')
    ?.getAttribute("data-state") === "checked"
const errorText = () =>
  document.querySelector('[data-testid="delivery-option-error-message"]')
    ?.textContent ?? null

beforeEach(() => {
  h.setShippingMethodAction.mockReset()
  h.calculatePriceForShippingOption.mockReset()
  h.push.mockReset()
})
afterEach(cleanup)

describe("Shipping step", () => {
  it("exposes each delivery option as a radio row named by its content", () => {
    render(<Shipping cart={cart} availableShippingMethods={options} />)
    const rows = Array.from(
      document.querySelectorAll('[data-testid="delivery-option-radio"]')
    )
    expect(rows).toHaveLength(2)
    rows.forEach((row) => {
      expect(row.getAttribute("role")).toBe("radio")
      // No aria-label override: the name comes from the name and the price.
      expect(row.hasAttribute("aria-label")).toBe(false)
    })
    expect(rows[0].textContent).toContain("Standard")
    expect(rows[0].textContent).toContain("$500.00")
    expect(rows[1].textContent).toContain("Express")
    expect(rows[1].textContent).toContain("$1,500.00")
    expect(rows[0].getAttribute("aria-checked")).toBe("true")
    expect(rows[0].className).toContain("border-gold-deep")
    expect(rows[1].className).toContain("border-line-strong")
  })

  it("keeps the Continue to payment button", () => {
    render(<Shipping cart={cart} availableShippingMethods={options} />)
    expect(
      document.querySelector('[data-testid="submit-delivery-option-button"]')
    ).not.toBeNull()
  })

  it("shows the mapped text and restores the cart's selection on failure", async () => {
    h.setShippingMethodAction.mockResolvedValue({
      ok: false,
      code: "shipping_unavailable",
      error: CHECKOUT_ERROR_MESSAGES.shipping_unavailable,
    })
    render(<Shipping cart={cart} availableShippingMethods={options} />)
    expect(isChecked("Standard")).toBe(true)
    await act(async () => {
      await userEvent.click(option("Express"))
    })
    expect(h.setShippingMethodAction).toHaveBeenCalledWith({
      cartId: "cart_1",
      shippingMethodId: "so_exp",
    })
    expect(errorText()).toBe(CHECKOUT_ERROR_MESSAGES.shipping_unavailable)
    expect(isChecked("Standard")).toBe(true)
    expect(isChecked("Express")).toBe(false)
  })

  it("shows fixed text if the action throws", async () => {
    h.setShippingMethodAction.mockRejectedValue(new Error("hunter2"))
    render(<Shipping cart={cart} availableShippingMethods={options} />)
    await act(async () => {
      await userEvent.click(option("Express"))
    })
    expect(errorText()).toBe(CHECKOUT_ERROR_MESSAGES.unknown)
    expect(isChecked("Standard")).toBe(true)
  })

  it("keeps the new selection on success", async () => {
    h.setShippingMethodAction.mockResolvedValue({ ok: true })
    render(<Shipping cart={cart} availableShippingMethods={options} />)
    await act(async () => {
      await userEvent.click(option("Express"))
    })
    expect(errorText()).toBeNull()
    expect(isChecked("Express")).toBe(true)
  })

  it("follows the cart's method when the cart changes", async () => {
    const view = render(
      <Shipping cart={cart} availableShippingMethods={options} />
    )
    view.rerender(
      <Shipping
        cart={
          {
            id: "cart_1",
            currency_code: "usd",
            shipping_methods: [
              { id: "sm_2", shipping_option_id: "so_exp", name: "Express", amount: 1500 },
            ],
          } as never
        }
        availableShippingMethods={options}
      />
    )
    expect(isChecked("Express")).toBe(true)
  })

  it("renders without crashing when the options could not be listed", () => {
    expect(() =>
      render(<Shipping cart={cart} availableShippingMethods={null} />)
    ).not.toThrow()
    expect(document.body.textContent).toContain("Delivery")
  })
})
