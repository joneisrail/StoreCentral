// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

const customerData = vi.hoisted(() => ({ retrieveCustomer: vi.fn() }))
vi.mock("@lib/data/customer", () => ({
  retrieveCustomer: customerData.retrieveCustomer,
  signout: vi.fn(),
  login: vi.fn(),
  signup: vi.fn(),
}))
vi.mock("next/navigation", () => ({
  usePathname: () => "/us/account/orders",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  redirect: vi.fn(),
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock("@modules/common/components/interactive-link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

import AccountPageLayout from "./layout"
import LoginDefault from "./@login/default"

afterEach(cleanup)

describe("account layout, signed out, non-login route", () => {
  it("shows the sign-in view (not a blank page) using the login slot default", async () => {
    customerData.retrieveCustomer.mockResolvedValue(null)
    const ui = await AccountPageLayout({
      dashboard: <div data-testid="dashboard-slot" />,
      login: <LoginDefault />,
    })
    const { container } = render(ui)
    expect(container.querySelector('[data-testid="login-page"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="sign-in-button"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="dashboard-slot"]')).toBeNull()
  })
})
