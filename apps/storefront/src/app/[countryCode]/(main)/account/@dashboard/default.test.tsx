// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../../test/render"

vi.mock("@lib/data/customer", () => ({ signout: vi.fn() }))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) => <a href={href}>{children}</a>,
}))

import DashboardDefault from "./default"

afterEach(cleanup)

describe("@dashboard default", () => {
  it("tells a signed-in user so, with account and sign-out, and no reset form", () => {
    const { container } = render(<DashboardDefault />)
    expect(container.textContent).toContain("You're already signed in.")
    expect(container.querySelector('a[href="/account"]')).not.toBeNull()
    expect(container.querySelector("button[type=submit]")?.textContent).toBe(
      "Sign out"
    )
    expect(container.querySelector("input")).toBeNull()
  })
})
