// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("@lib/data/locales", () => ({ listLocales: async () => [] }))
vi.mock("@lib/data/locale-actions", () => ({ getLocale: async () => null }))
let categoriesImpl: () => Promise<unknown> = async () => []
vi.mock("@lib/data/categories", () => ({
  listTopLevelCategories: () => categoriesImpl(),
}))
vi.mock("@medusajs/icons", () => ({
  Heart: () => <svg data-icon="heart" />,
  User: () => <svg data-icon="user" />,
}))
vi.mock("@modules/wishlist/components/wishlist-provider", () => ({
  useWishlistCount: () => 2,
}))
vi.mock("@lib/data/regions", () => ({ getRegion: async () => null }))
vi.mock("@lib/data/search-insights", () => ({
  getPopularSearches: async () => null,
  getTrendingProducts: async () => null,
}))
vi.mock("next/image", () => ({
  default: ({ src, alt, priority: _p, ...rest }: Record<string, unknown>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src as string} alt={alt as string} {...rest} />
  ),
}))
vi.mock("@lib/util/store-name", () => ({ getStoreName: () => "Store" }))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
// Never resolves, so the Suspense fallback is what renders.
vi.mock("@modules/layout/components/cart-button", () => ({
  default: () => {
    throw new Promise(() => {})
  },
}))
vi.mock("@modules/layout/components/search", () => ({ default: () => null }))
vi.mock("@modules/layout/components/side-menu", () => ({ default: () => null }))

import Nav from "./index"

const html = async () =>
  renderToStaticMarkup(await Nav({ countryCode: "us" }))

const linkClass = (markup: string, testId: string) => {
  const doc = new DOMParser().parseFromString(markup, "text/html")
  return doc.querySelector(`[data-testid="${testId}"]`)?.className ?? ""
}

describe("Nav header links", () => {
  it("gives the store-name link a 44px minimum height", async () => {
    expect(linkClass(await html(), "nav-store-link")).toContain("min-h-[44px]")
  })

  it("renders the colour mode switch in the header", async () => {
    expect(await html()).toContain('data-testid="mode-toggle"')
  })

  it("keeps the Suspense fallback cart link a 44px target on one line", async () => {
    const cls = linkClass(await html(), "nav-cart-link")
    expect(cls).toContain("min-h-[44px]")
    expect(cls).toContain("whitespace-nowrap")
    expect(cls).toContain("min-w-[44px]")
  })

  it("is a 72px header", async () => {
    expect(await html()).toMatch(/<header[^>]*class="[^"]*h-\[72px\]/)
  })

  it("renders the primary nav links from a brands-only category list", async () => {
    categoriesImpl = async () => [
      {
        id: "b",
        name: "Brands",
        handle: "brands",
        parent_category: null,
        category_children: [{ id: "c", name: "Chanel", handle: "chanel" }],
      },
    ]
    const markup = await html()
    expect(markup).toContain('aria-label="Primary"')
    expect(markup).toContain("Fragrance")
    expect(markup).toContain("New Arrivals")
  })

  it("still renders when categories fail, with Shop as a plain link", async () => {
    categoriesImpl = async () => {
      throw new Error("down")
    }
    const markup = await html()
    expect(markup).toContain('data-testid="nav-store-link"')
    const doc = new DOMParser().parseFromString(markup, "text/html")
    const shop = Array.from(
      doc.querySelectorAll('nav[aria-label="Primary"] a')
    ).find((a) => a.textContent === "Shop")
    expect(shop).toBeTruthy()
  })

  it("renders wishlist and account icon links with labels", async () => {
    const doc = new DOMParser().parseFromString(await html(), "text/html")
    const wl = doc.querySelector('[data-testid="nav-wishlist-link"]')
    expect(wl?.getAttribute("aria-label")).toContain("Wishlist")
    expect(wl?.getAttribute("href")).toBe("/account/wishlist")
    expect(
      doc.querySelector('[data-testid="nav-account-link"]')?.getAttribute("aria-label")
    ).toBe("Account")
  })

  it("keeps the mobile header from overflowing and the wordmark centred", async () => {
    const markup = await html()
    const doc = new DOMParser().parseFromString(markup, "text/html")
    const row = doc.querySelector("header > div")?.className ?? ""
    // Equal-minimum side columns around the wordmark, flex again from small.
    expect(row).toContain(
      "grid-cols-[minmax(106px,1fr)_minmax(0,auto)_minmax(106px,1fr)]"
    )
    expect(row).toContain("small:flex")
    const word = linkClass(markup, "nav-store-link")
    expect(word).toContain("min-w-0")
    // text-overflow does not apply to a flex container, so the ellipsis
    // lives on an inner block span.
    expect(word).not.toContain("truncate")
    const inner = doc.querySelector('[data-testid="nav-store-link"] > span')
    expect(inner?.className).toContain("truncate")
    expect(inner?.className).toContain("min-w-0")
    expect(inner?.textContent).toBe("Store")
    expect(markup).toContain('data-testid="mode-toggle"')
  })

  it("shows the logo alone and keeps the store name visually hidden as the link's accessible name", async () => {
    const doc = new DOMParser().parseFromString(await html(), "text/html")
    const link = doc.querySelector('[data-testid="nav-store-link"]')
    const img = link?.querySelector("img")
    expect(img?.getAttribute("src")).toBe("/brand/logo-gold.png")
    // Decorative: the name text supplies the accessible name.
    expect(img?.getAttribute("alt")).toBe("")
    expect(link?.textContent).toBe("Store")
    const spans = link?.querySelectorAll("span") ?? []
    expect(spans).toHaveLength(1)
    // Never shown beside the logo, at any width.
    expect(spans[0].className).toContain("sr-only")
    expect(spans[0].className).not.toContain("not-sr-only")
  })
})
