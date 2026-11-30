// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../test/render"

// jsdom does not lay anything out, so these tests cannot measure overflow.
// They pin the responsive classes that keep the cart items inside a 390px
// viewport below the `small` (1024px) breakpoint. The layout itself was
// checked in Chrome.

vi.mock("@lib/data/checkout-actions", () => ({
  updateLineAction: vi.fn(),
  removeLineAction: vi.fn(),
}))
vi.mock("@modules/products/components/thumbnail", () => ({
  default: () => null,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

import ItemsTemplate from "./items"
import CartTemplate from "./index"

const cart = {
  id: "cart_1",
  currency_code: "usd",
  items: [
    {
      id: "li_1",
      title: "50 ml",
      product_title: "A very long fragrance name that has to wrap on a phone",
      product_handle: "long",
      quantity: 1,
      unit_price: 44.5,
      total: 44.5,
      variant: undefined,
    },
  ],
} as never

const q = (id: string) =>
  document.querySelector(`[data-testid="${id}"]`) as HTMLElement
const classes = (el: Element | null) => (el?.getAttribute("class") ?? "").split(/\s+/)

afterEach(cleanup)

describe("cart items at phone widths", () => {
  it("hides the Price header and cell below small", () => {
    render(<ItemsTemplate cart={cart} />)
    for (const id of ["cart-price-header", "product-unit-price-cell"]) {
      expect(classes(q(id))).toEqual(expect.arrayContaining(["hidden", "small:table-cell"]))
    }
  })

  it("uses a fixed table layout below small and the automatic one from small up", () => {
    render(<ItemsTemplate cart={cart} />)
    expect(classes(q("cart-items-table"))).toEqual(
      expect.arrayContaining(["table-fixed", "small:table-auto"])
    )
  })

  it("lets the title cell shrink and wrap", () => {
    render(<ItemsTemplate cart={cart} />)
    expect(classes(q("product-title-cell"))).toEqual(
      expect.arrayContaining(["min-w-0", "break-words"])
    )
  })

  it("keeps the 44px quantity and delete targets", () => {
    render(<ItemsTemplate cart={cart} />)
    const select = q("product-select-button")
    expect(classes(select)).toEqual(
      expect.arrayContaining(["min-h-[44px]", "w-12", "small:w-16"])
    )
    // The badge around the select is 44px high and 48px wide below small.
    expect(classes(select.parentElement)).toEqual(
      expect.arrayContaining(["h-11", "w-12", "p-0", "small:w-14", "small:p-4"])
    )
    const remove = q("product-delete-button").querySelector("button")
    expect(classes(remove)).toEqual(
      expect.arrayContaining(["min-h-[44px]", "min-w-[44px]"])
    )
  })

  it("lets the items panel shrink inside the grid", () => {
    render(<CartTemplate cart={cart} customer={{ id: "cus_1" } as never} />)
    const panel = q("cart-items-table").closest("div.bg-paper")
    expect(classes(panel)).toEqual(
      expect.arrayContaining(["min-w-0", "p-4", "small:p-6"])
    )
  })
})
