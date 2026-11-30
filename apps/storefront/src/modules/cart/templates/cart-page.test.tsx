// @vitest-environment jsdom
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../test/render"

const h = vi.hoisted(() => ({
  updateLineAction: vi.fn(),
  removeLineAction: vi.fn(),
  applyPromotionAction: vi.fn(),
  removePromotionAction: vi.fn(),
}))

vi.mock("@lib/data/checkout-actions", () => h)
vi.mock("@modules/products/components/thumbnail", () => ({
  default: () => null,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))
// The icons package renders with the hoisted React copy.
vi.mock("@medusajs/icons", () => ({
  ArrowUpRightMini: () => <svg aria-hidden="true" />,
}))

import CartTemplate from "./index"

const variantLine = (id: string, variantId: string, size: string) => ({
  id,
  title: size,
  product_id: "prod_1",
  product_title: "Oud Wood",
  product_handle: "oud-wood",
  variant_id: variantId,
  quantity: 1,
  unit_price: 100,
  total: 100,
  created_at: id === "li_1" ? "2026-11-01" : "2026-11-02",
  variant: {
    id: variantId,
    title: size,
    manage_inventory: false,
    options: [{ id: `opt_${size}`, value: size, option: { title: "Size" } }],
  },
})

const cartWith = (items: unknown[]) =>
  ({
    id: "cart_1",
    currency_code: "usd",
    region: { id: "reg_1" },
    items,
    promotions: [],
    item_subtotal: 100 * items.length,
    total: 100 * items.length,
  }) as never

const rows = () =>
  Array.from(document.querySelectorAll('[data-testid="product-row"]'))

beforeEach(() => {
  for (const fn of Object.values(h)) {
    fn.mockReset()
  }
})
afterEach(cleanup)

describe("cart page", () => {
  it("renders two variants of one product as two lines with their own controls", async () => {
    h.updateLineAction.mockResolvedValue({ ok: true })
    render(
      <CartTemplate
        cart={cartWith([
          variantLine("li_1", "var_50", "50 ml"),
          variantLine("li_2", "var_100", "100 ml"),
        ])}
        customer={{ id: "cus_1" } as never}
      />
    )
    expect(rows()).toHaveLength(2)
    const selects = rows().map(
      (row) =>
        row.querySelector(
          '[data-testid="product-select-button"]'
        ) as HTMLSelectElement
    )
    expect(selects.every(Boolean)).toBe(true)
    expect(
      rows().map((row) =>
        row.querySelector('[data-testid="product-delete-button"]')
      )
    ).not.toContain(null)

    const hundred = rows().find((row) =>
      row.textContent?.includes("100 ml")
    ) as HTMLElement
    await act(async () => {
      await userEvent.selectOptions(
        hundred.querySelector(
          '[data-testid="product-select-button"]'
        ) as HTMLSelectElement,
        "2"
      )
    })
    expect(h.updateLineAction).toHaveBeenCalledWith({
      lineId: "li_2",
      quantity: 2,
    })
  })

  it("shows the empty state after the last line is removed", async () => {
    h.removeLineAction.mockResolvedValue({ ok: true })
    const view = render(
      <CartTemplate
        cart={cartWith([variantLine("li_1", "var_50", "50 ml")])}
        customer={{ id: "cus_1" } as never}
      />
    )
    expect(rows()).toHaveLength(1)
    await act(async () => {
      await userEvent.click(
        document.querySelector(
          '[data-testid="product-delete-button"] button'
        ) as HTMLButtonElement
      )
    })
    expect(h.removeLineAction).toHaveBeenCalledWith("li_1")

    // The action revalidates the carts tag; Next re-renders with the new cart.
    view.rerender(
      <CartTemplate cart={cartWith([])} customer={{ id: "cus_1" } as never} />
    )
    expect(rows()).toHaveLength(0)
    expect(
      document.querySelector('[data-testid="empty-cart-message"]')
    ).not.toBeNull()
  })

  it("keeps the line and shows the mapped text when removal fails", async () => {
    h.removeLineAction.mockResolvedValue({
      ok: false,
      code: "unknown",
      error: CHECKOUT_ERROR_MESSAGES.unknown,
    })
    render(
      <CartTemplate
        cart={cartWith([variantLine("li_1", "var_50", "50 ml")])}
        customer={{ id: "cus_1" } as never}
      />
    )
    await act(async () => {
      await userEvent.click(
        document.querySelector(
          '[data-testid="product-delete-button"] button'
        ) as HTMLButtonElement
      )
    })
    expect(rows()).toHaveLength(1)
    expect(document.body.textContent).toContain(CHECKOUT_ERROR_MESSAGES.unknown)
  })
})
