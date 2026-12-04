// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../test/render"

vi.mock("@lib/data/checkout-actions", () => ({
  updateLineAction: vi.fn(),
  removeLineAction: vi.fn(),
  applyPromotionAction: vi.fn(),
  removePromotionAction: vi.fn(),
}))
// The real Thumbnail runs; only the image element is replaced.
vi.mock("@modules/common/components/safe-image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt?: string }) => <img data-testid="thumb" alt={alt} />,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href?: string
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock("@medusajs/icons", () => ({
  ArrowUpRightMini: () => <svg aria-hidden="true" />,
}))

import CartTemplate from "./index"

afterEach(cleanup)

const line = {
  id: "li_1",
  title: "50 ml",
  product_title: "Oud Wood",
  product_handle: "oud-wood",
  thumbnail: "/t.jpg",
  quantity: 2,
  unit_price: 100,
  total: 200,
  created_at: "2026-11-01",
  variant: { id: "var_1", title: "50 ml", manage_inventory: false },
}

const cart = {
  id: "cart_1",
  currency_code: "usd",
  region: { id: "reg_1" },
  items: [line],
  promotions: [],
  item_subtotal: 200,
  total: 200,
} as never

const q = (id: string) =>
  document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

describe("cart page structure", () => {
  it("has exactly one h1, the light serif Cart title", () => {
    render(<CartTemplate cart={cart} customer={null} />)
    const h1s = document.querySelectorAll("h1")
    expect(h1s).toHaveLength(1)
    expect(h1s[0].textContent).toBe("Cart")
    const cls = h1s[0].className.split(/\s+/)
    expect(cls).toEqual(expect.arrayContaining(["font-serif", "font-light"]))
    expect(cls).not.toContain("font-semibold")
  })

  it("titles the summary with an h2", () => {
    render(<CartTemplate cart={cart} customer={{ id: "c" } as never} />)
    const h2 = Array.from(document.querySelectorAll("h2")).map(
      (h) => h.textContent
    )
    expect(h2).toContain("Summary")
  })

  it("keeps the checkout link target and the full-width button", () => {
    render(<CartTemplate cart={cart} customer={{ id: "c" } as never} />)
    const link = q("checkout-button") as HTMLAnchorElement
    expect(link.getAttribute("href")).toBe("/checkout?step=address")
    expect(link.querySelector("button")?.textContent).toBe("Go to checkout")
    expect(link.className.split(/\s+/)).toContain("block")
  })

  it("gives the quantity select and remove control accessible names", () => {
    render(<CartTemplate cart={cart} customer={{ id: "c" } as never} />)
    expect(q("product-select-button")?.getAttribute("aria-label")).toBe(
      "Quantity for Oud Wood"
    )
    expect(
      q("product-delete-button")?.querySelector("button")?.getAttribute("aria-label")
    ).toBe("Remove item")
  })

  it("names the thumbnail link after the product", () => {
    render(<CartTemplate cart={cart} customer={{ id: "c" } as never} />)
    const img = q("thumb") as HTMLImageElement
    expect(img.getAttribute("alt")).toBe("Oud Wood")
    const link = img.closest("a")
    expect(link?.getAttribute("href")).toBe("/products/oud-wood")
    expect(link?.getAttribute("aria-hidden")).toBeNull()
  })

  it("lays out two columns from small with a sticky, top-aligned summary", () => {
    render(<CartTemplate cart={cart} customer={{ id: "c" } as never} />)
    const grid = q("cart-container")?.querySelector("div.grid") as HTMLElement
    const gcls = grid.className.split(/\s+/)
    expect(gcls).toEqual(
      expect.arrayContaining(["grid-cols-1", "small:items-start"])
    )
    expect(gcls.some((c) => c.startsWith("lg:"))).toBe(false)
    const sticky = q("cart-summary-column") as HTMLElement
    expect(sticky.className).toContain("small:sticky")
    expect(sticky.className).toContain("small:top-[calc(72px+1.5rem)]")
    expect(sticky.className.split(/\s+/)).toContain("min-w-0")
  })

  it("renders the sign-in note as a bordered note, not a banner", () => {
    render(<CartTemplate cart={cart} customer={null} />)
    const button = q("sign-in-button")
    expect(button?.className).not.toMatch(/\bh-11\b/)
    expect(button?.closest("a")?.getAttribute("href")).toBe("/account")
  })
})

describe("empty cart", () => {
  it("shows the message and a 44px Continue shopping link to /store", () => {
    render(<CartTemplate cart={null} customer={null} />)
    expect(q("empty-cart-message")).not.toBeNull()
    expect(document.querySelectorAll("h1")).toHaveLength(1)
    const link = Array.from(document.querySelectorAll("a")).find(
      (a) => a.textContent?.trim() === "Continue shopping"
    )
    expect(link?.getAttribute("href")).toBe("/store")
    expect(link?.className).toContain("min-h-[44px]")
  })
})
