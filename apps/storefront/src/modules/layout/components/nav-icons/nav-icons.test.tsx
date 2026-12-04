// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("@medusajs/icons", () => ({
  Heart: () => <svg data-icon="heart" />,
  User: () => <svg data-icon="user" />,
}))

let ids: string[] = []
vi.mock("@modules/wishlist/components/wishlist-provider", () => ({
  useWishlistCount: () => ids.length,
}))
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

import { AccountLink, WishlistLink } from "./index"

describe("nav icon links", () => {
  it("shows no wishlist badge at zero and a labelled one above", () => {
    ids = []
    const empty = renderToStaticMarkup(<WishlistLink />)
    expect(empty).toContain('aria-label="Wishlist"')
    expect(empty).not.toContain("data-testid=\"nav-wishlist-count\"")
    ids = ["a", "b"]
    const full = renderToStaticMarkup(<WishlistLink />)
    expect(full).toContain('aria-label="Wishlist, 2 saved"')
    expect(full).toContain('data-testid="nav-wishlist-count"')
  })

  it("renders a 44px account link", () => {
    const markup = renderToStaticMarkup(<AccountLink />)
    expect(markup).toContain('aria-label="Account"')
    expect(markup).toContain("min-h-[44px]")
    expect(markup).toContain("min-w-[44px]")
  })
})
