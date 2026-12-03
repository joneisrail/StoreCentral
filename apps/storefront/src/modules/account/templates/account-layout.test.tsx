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
vi.mock("@medusajs/icons", () => ({ ArrowUpRightMini: () => null }))
vi.mock("../components/account-nav", () => ({ default: () => null }))

import AccountLayout from "./account-layout"

afterEach(cleanup)

describe("AccountLayout", () => {
  // /customer-service has no page. A viewport prefetch of it returns a 404 whose
  // request the browser never finishes, so /account never reached network idle.
  it("does not prefetch the customer service link", () => {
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
