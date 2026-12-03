// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("@lib/data/locales", () => ({ listLocales: async () => [] }))
vi.mock("@lib/data/locale-actions", () => ({ getLocale: async () => null }))
vi.mock("@lib/data/regions", () => ({ getRegion: async () => null }))
vi.mock("@lib/data/search-insights", () => ({
  getPopularSearches: async () => null,
  getTrendingProducts: async () => null,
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
})
