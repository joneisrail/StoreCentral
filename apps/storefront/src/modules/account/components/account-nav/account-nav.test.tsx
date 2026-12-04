// @vitest-environment jsdom
import type { HttpTypes } from "@medusajs/types"
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

const pathMock = vi.hoisted(() => ({ path: "/account" }))
vi.mock("next/navigation", () => ({ usePathname: () => pathMock.path }))
vi.mock("@lib/data/customer", () => ({ signout: vi.fn() }))
vi.mock("@medusajs/icons", () => ({ ArrowRightOnRectangle: () => null }))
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

import AccountNav from "./index"

afterEach(cleanup)

const customer = { first_name: "Ada" } as HttpTypes.StoreCustomer

const current = (path: string) => {
  pathMock.path = path
  const { container } = render(<AccountNav customer={customer} />)
  const nav = container.querySelector(
    '[data-testid="account-nav"]'
  ) as HTMLElement
  return Array.from(nav.querySelectorAll('[aria-current="page"]'))
}

describe("AccountNav current page", () => {
  it.each([
    ["/account", "overview-link"],
    ["/account/profile", "profile-link"],
    ["/account/addresses", "addresses-link"],
    ["/account/orders", "orders-link"],
    ["/account/wishlist", "wishlist-link"],
  ])("marks exactly one item on %s", (path, testId) => {
    const marked = current(path)
    expect(marked).toHaveLength(1)
    expect(marked[0].getAttribute("data-testid")).toBe(testId)
  })

  it("marks only Orders on an order detail page", () => {
    const marked = current("/account/orders/details/order_1")
    expect(marked).toHaveLength(1)
    expect(marked[0].getAttribute("data-testid")).toBe("orders-link")
  })

  it("marks nothing on a look-alike path outside the nav", () => {
    expect(current("/account/orders-x")).toHaveLength(0)
  })

  it("keeps the logout button", () => {
    pathMock.path = "/account"
    const { container } = render(<AccountNav customer={customer} />)
    expect(
      container.querySelector('[data-testid="logout-button"]')
    ).not.toBeNull()
  })
})
