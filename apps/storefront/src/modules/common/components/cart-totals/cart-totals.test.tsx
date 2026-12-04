// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"

import CartTotals from "./index"

afterEach(cleanup)

const totals = {
  currency_code: "usd",
  total: 1200,
  item_subtotal: 1000,
  shipping_subtotal: 200,
  tax_total: 0,
  discount_subtotal: 50,
}

describe("CartTotals", () => {
  it("keeps every test id and value", () => {
    render(<CartTotals totals={totals} />)
    const get = (id: string) =>
      document.querySelector(`[data-testid="${id}"]`) as HTMLElement
    expect(get("cart-subtotal").getAttribute("data-value")).toBe("1000")
    expect(get("cart-shipping").getAttribute("data-value")).toBe("200")
    expect(get("cart-taxes").getAttribute("data-value")).toBe("0")
    expect(get("cart-discount").getAttribute("data-value")).toBe("50")
    expect(get("cart-total").getAttribute("data-value")).toBe("1200")
  })

  it("gaps each row and keeps the amounts from shrinking or wrapping", () => {
    render(<CartTotals totals={totals} />)
    for (const id of ["subtotal", "shipping", "discount", "taxes", "total"]) {
      const amount = document.querySelector(
        `[data-testid="cart-${id}"]`
      ) as HTMLElement
      expect(amount.className).toContain("shrink-0")
      expect(amount.className).toContain("text-right")
      expect(amount.className).toContain("whitespace-nowrap")
      expect(amount.parentElement!.className).toContain("gap-x-4")
    }
  })
})
