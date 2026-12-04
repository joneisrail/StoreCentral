// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

const listProducts = vi.fn()
vi.mock("@lib/data/products", () => ({
  listProducts: (...a: unknown[]) => listProducts(...a),
}))
vi.mock("@lib/data/regions", () => ({
  getRegion: vi.fn().mockResolvedValue({ id: "reg_1" }),
}))
vi.mock("@modules/products/components/product-preview", () => ({
  default: ({ product }: { product: { id: string; title: string } }) => (
    <div data-testid="card">{product.title}</div>
  ),
}))

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) => <a href={href}>{children}</a>,
}))

import WishlistGrid from "./index"

beforeEach(() => {
  listProducts.mockReset()
})
afterEach(() => cleanup())

describe("WishlistGrid", () => {
  it("shows the empty state without fetching products", async () => {
    render(await WishlistGrid({ productIds: [], countryCode: "us" }))
    const empty = document.querySelector('[data-testid="wishlist-empty"]')
    expect(empty?.querySelector("p")?.textContent).toBe("Your wishlist is empty.")
    expect(empty?.querySelector('a[href="/store"]')?.textContent).toBe(
      "Start shopping"
    )
    expect(listProducts).not.toHaveBeenCalled()
  })

  it("renders saved products in saved order and skips missing ones", async () => {
    listProducts.mockResolvedValue({
      response: {
        products: [
          { id: "b", title: "Bravo" },
          { id: "a", title: "Alpha" },
        ],
        count: 2,
      },
    })
    render(
      await WishlistGrid({
        productIds: ["a", "gone", "b"],
        countryCode: "us",
      })
    )
    const cards = Array.from(document.querySelectorAll('[data-testid="card"]'))
    expect(cards.map((c) => c.textContent)).toEqual(["Alpha", "Bravo"])
  })

  it("shows every saved product, newest first, when more than one chunk exists", async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `p${i}`)
    // Like the Store API: never more than 100 products per request.
    listProducts.mockImplementation(async (arg: unknown) => {
      const { queryParams } = arg as { queryParams: { id: string[]; limit: number } }
      return {
        response: {
          products: queryParams.id
            .slice(0, Math.min(queryParams.limit, 100))
            .map((id) => ({ id, title: id })),
        },
      }
    })
    render(await WishlistGrid({ productIds: ids, countryCode: "us" }))
    const cards = Array.from(document.querySelectorAll('[data-testid="card"]'))
    expect(cards.map((c) => c.textContent)).toEqual(ids)
    for (const call of listProducts.mock.calls) {
      expect(call[0].queryParams.id.length).toBeLessThanOrEqual(100)
    }
  })

  it("shows the empty state when no saved product exists any more", async () => {
    listProducts.mockResolvedValue({ response: { products: [], count: 0 } })
    render(await WishlistGrid({ productIds: ["gone"], countryCode: "us" }))
    expect(document.querySelector("[data-testid=wishlist-empty] p")?.textContent).toBe("Your wishlist is empty.")
  })
})

vi.mock("@lib/data/wishlist", () => ({
  listWishlistAction: vi.fn(),
  toggleWishlistAction: vi.fn(),
  mergeGuestWishlistAction: vi.fn(),
}))
