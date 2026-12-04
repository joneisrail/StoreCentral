// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

const sitePageMock = vi.hoisted(() => ({
  hrefs: {} as Record<string, string | null>,
}))
vi.mock("@lib/content/site-pages", () => ({
  getSitePageHref: (key: string) => sitePageMock.hrefs[key] ?? null,
}))
vi.mock("@lib/data/customer", () => ({ signup: vi.fn() }))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) => <a href={href}>{children}</a>,
}))
vi.mock("@modules/common/components/input", () => ({ default: () => null }))
vi.mock("@modules/checkout/components/error-message", () => ({
  default: () => null,
}))
vi.mock("@modules/checkout/components/submit-button", () => ({
  SubmitButton: ({ children }: { children: React.ReactNode }) => (
    <button>{children}</button>
  ),
}))
vi.mock("@modules/account/templates/login-template", () => ({
  LOGIN_VIEW: { SIGN_IN: "sign-in", REGISTER: "register" },
}))

import Register from "./index"

afterEach(() => {
  cleanup()
  sitePageMock.hrefs = {}
})

const mount = () =>
  render(<Register setCurrentView={() => {}} storeName="Maison" />)

describe("Register consent sentence", () => {
  it("renders the sentence as plain text with no content links by default", () => {
    mount()
    expect(document.body.textContent).toContain(
      "By creating an account, you agree to Maison's Privacy Policy and Terms of Use."
    )
    expect(document.querySelector('a[href*="/content/"]')).toBeNull()
    expect(document.querySelectorAll("form a")).toHaveLength(0)
  })

  it("links both pages when both are set", () => {
    sitePageMock.hrefs = { privacy: "/privacy", terms: "/terms" }
    mount()
    expect(document.querySelector('a[href="/privacy"]')?.textContent).toBe(
      "Privacy Policy"
    )
    expect(document.querySelector('a[href="/terms"]')?.textContent).toBe(
      "Terms of Use"
    )
  })

  it("links only the page that exists", () => {
    sitePageMock.hrefs = { terms: "/terms" }
    mount()
    expect(document.querySelectorAll("form a")).toHaveLength(1)
    expect(document.body.textContent).toContain("Privacy Policy and")
  })
})
