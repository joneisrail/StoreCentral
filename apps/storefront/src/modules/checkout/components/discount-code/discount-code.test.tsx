// @vitest-environment jsdom
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const h = vi.hoisted(() => ({
  applyPromotionAction: vi.fn(),
  removePromotionAction: vi.fn(),
}))

vi.mock("@lib/data/checkout-actions", () => h)
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

import Summary from "@modules/cart/templates/summary"
import DiscountCode from "./index"

const invalid = {
  ok: false,
  code: "discount_invalid",
  error: CHECKOUT_ERROR_MESSAGES.discount_invalid,
}

const baseCart = {
  id: "cart_1",
  currency_code: "usd",
  item_subtotal: 10000,
  total: 10000,
  promotions: [],
  shipping_methods: [],
}

const withSave10 = {
  ...baseCart,
  discount_subtotal: 1000,
  total: 9000,
  promotions: [
    {
      id: "promo_1",
      code: "SAVE10",
      is_automatic: false,
      application_method: { type: "percentage", value: 10, currency_code: "usd" },
    },
  ],
}

const q = (id: string) =>
  document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const input = () => q("discount-input") as HTMLInputElement

const openBox = async () => {
  await act(async () => {
    await userEvent.click(q("add-discount-button")!)
  })
}

beforeEach(() => {
  h.applyPromotionAction.mockReset()
  h.removePromotionAction.mockReset()
})
afterEach(cleanup)

describe("DiscountCode", () => {
  it("shows the mapped text for an invalid code submitted with Enter", async () => {
    h.applyPromotionAction.mockResolvedValue(invalid)
    render(<DiscountCode cart={baseCart as never} />)
    await openBox()
    await act(async () => {
      await userEvent.type(input(), "BADCODE{enter}")
    })
    expect(h.applyPromotionAction).toHaveBeenCalledWith("BADCODE")
    expect(q("discount-error-message")?.textContent).toBe(
      CHECKOUT_ERROR_MESSAGES.discount_invalid
    )
    expect(document.body.textContent).not.toContain("is invalid")
  })

  it("shows the same text for a code the backend silently ignored", async () => {
    // applyPromotionAction compares the returned promotions and reports it.
    h.applyPromotionAction.mockResolvedValue(invalid)
    render(<DiscountCode cart={baseCart as never} />)
    await openBox()
    await act(async () => {
      await userEvent.type(input(), "EXPIRED")
      await userEvent.click(q("discount-apply-button")!)
    })
    expect(q("discount-error-message")?.textContent).toBe(
      CHECKOUT_ERROR_MESSAGES.discount_invalid
    )
  })

  it("shows fixed text if the action throws", async () => {
    h.applyPromotionAction.mockRejectedValue(new Error("hunter2"))
    render(<DiscountCode cart={baseCart as never} />)
    await openBox()
    await act(async () => {
      await userEvent.type(input(), "X{enter}")
    })
    expect(q("discount-error-message")?.textContent).toBe(
      CHECKOUT_ERROR_MESSAGES.unknown
    )
    expect(document.body.textContent).not.toContain("hunter2")
  })

  it("does not call the action for an empty code", async () => {
    render(<DiscountCode cart={baseCart as never} />)
    await openBox()
    await act(async () => {
      await userEvent.type(input(), "   {enter}")
    })
    expect(h.applyPromotionAction).not.toHaveBeenCalled()
  })

  it("clears the input after a valid code and lists it with a remove control and the discount row", async () => {
    h.applyPromotionAction.mockResolvedValue({ ok: true })
    const view = render(<Summary cart={baseCart as never} />)
    await openBox()
    await act(async () => {
      await userEvent.type(input(), "SAVE10{enter}")
    })
    expect(h.applyPromotionAction).toHaveBeenCalledWith("SAVE10")
    expect(input().value).toBe("")
    expect(q("discount-error-message")).toBeNull()

    // The action revalidated the carts tag; Next re-renders with the new cart.
    view.rerender(<Summary cart={withSave10 as never} />)
    expect(q("discount-code")?.textContent).toContain("SAVE10")
    expect(q("remove-discount-button")).not.toBeNull()
    expect(q("cart-discount")).not.toBeNull()
  })

  it("removes a code through removePromotionAction and updates the list", async () => {
    h.removePromotionAction.mockResolvedValue({ ok: true })
    const view = render(<Summary cart={withSave10 as never} />)
    await act(async () => {
      await userEvent.click(q("remove-discount-button")!)
    })
    expect(h.removePromotionAction).toHaveBeenCalledWith("SAVE10")
    expect(q("discount-row")).toBeNull()

    view.rerender(<Summary cart={baseCart as never} />)
    expect(q("discount-row")).toBeNull()
    expect(q("cart-discount")).toBeNull()
  })

  it("keeps the code and shows mapped text when removal fails", async () => {
    h.removePromotionAction.mockResolvedValue({
      ok: false,
      code: "network",
      error: CHECKOUT_ERROR_MESSAGES.network,
    })
    render(<DiscountCode cart={withSave10 as never} />)
    await act(async () => {
      await userEvent.click(q("remove-discount-button")!)
    })
    expect(q("discount-row")).not.toBeNull()
    expect(document.body.textContent).toContain(CHECKOUT_ERROR_MESSAGES.network)
  })

  it("has controls at least 44 px high", async () => {
    render(<DiscountCode cart={withSave10 as never} />)
    await openBox()
    for (const id of [
      "add-discount-button",
      "discount-input",
      "discount-apply-button",
      "remove-discount-button",
    ]) {
      const cls = q(id)?.className ?? ""
      expect(cls, id).toContain("min-h-[44px]")
      expect(cls, id).not.toContain("lg:min-h-0")
    }
  })
})
