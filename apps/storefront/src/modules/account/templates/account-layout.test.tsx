// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../test/render"

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
    prefetch,
  }: {
    children: React.ReactNode
    href: string
    prefetch?: boolean
  }) => (
    <a href={href} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
}))
const sitePageMock = vi.hoisted(() => ({ customerService: null as string | null }))
vi.mock("@lib/content/site-pages", () => ({
  getSitePageHref: (key: string) =>
    key === "customerService" ? sitePageMock.customerService : null,
}))
vi.mock("@medusajs/icons", () => ({ ArrowUpRightMini: () => null }))
vi.mock("../components/account-nav", () => ({ default: () => null }))

import AccountLayout from "./account-layout"

afterEach(() => {
  cleanup()
  sitePageMock.customerService = null
})

describe("AccountLayout", () => {
  // A viewport prefetch of a missing page returns a 404 whose request the
  // browser never finishes, so /account never reached network idle.
  it("renders no Got questions block by default", () => {
    render(
      <AccountLayout customer={null}>
        <div />
      </AccountLayout>
    )
    expect(document.body.textContent).not.toContain("Got questions?")
    expect(document.querySelector('a[href="/customer-service"]')).toBeNull()
  })

  it("renders the Got questions block when customerService is set", () => {
    sitePageMock.customerService = "/help"
    render(
      <AccountLayout customer={null}>
        <div />
      </AccountLayout>
    )
    expect(document.body.textContent).toContain("Got questions?")
    expect(document.querySelector('a[href="/help"]')).not.toBeNull()
  })

  it("does not prefetch the customer service link", () => {
    sitePageMock.customerService = "/customer-service"
    render(
      <AccountLayout customer={null}>
        <div />
      </AccountLayout>
    )
    const link = document.querySelector('a[href="/customer-service"]')
    expect(link).not.toBeNull()
    expect(link?.getAttribute("data-prefetch")).toBe("false")
  })
})
