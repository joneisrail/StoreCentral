// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) => <a href={href}>{children}</a>,
}))

import OrderOverview from "./index"

afterEach(cleanup)

describe("OrderOverview empty state", () => {
  it("offers a Start shopping link to the store", () => {
    const { container } = render(<OrderOverview orders={[]} />)
    const link = container.querySelector('a[href="/store"]')
    expect(link?.textContent).toContain("Start shopping")
    expect(
      container.querySelector('[data-testid="no-orders-container"]')
    ).not.toBeNull()
  })
})
