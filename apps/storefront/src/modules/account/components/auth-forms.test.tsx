// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../test/render"

vi.mock("@lib/content/site-pages", () => ({ getSitePageHref: () => null }))
vi.mock("@lib/data/customer", () => ({
  login: vi.fn(),
  signup: vi.fn(),
  confirmEmailVerification: vi.fn().mockResolvedValue({ success: true }),
}))
vi.mock("@lib/data/account-actions", () => ({
  requestPasswordResetAction: vi.fn(),
  resetPasswordAction: vi.fn(),
}))
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("token=abc"),
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) => <a href={href}>{children}</a>,
}))

import ForgotPassword from "./forgot-password"
import Login from "./login"
import Register from "./register"
import ResetPassword from "./reset-password"
import VerifyAccount from "./verify-account"

afterEach(cleanup)

const labelled = (container: HTMLElement, text: string) => {
  const label = Array.from(container.querySelectorAll("label")).find((l) =>
    l.textContent?.startsWith(text)
  )
  expect(label, `label ${text}`).toBeDefined()
  const input = container.querySelector(`[id="${label!.htmlFor}"]`)
  expect(input, `input for ${text}`).not.toBeNull()
  return input as HTMLInputElement
}

describe("auth pages", () => {
  it("login labels its fields and has one h1", () => {
    const { container } = render(<Login setCurrentView={() => {}} />)
    expect(labelled(container, "Email").getAttribute("data-testid")).toBe(
      "email-input"
    )
    expect(labelled(container, "Password").getAttribute("data-testid")).toBe(
      "password-input"
    )
    expect(container.querySelectorAll("h1")).toHaveLength(1)
    expect(container.querySelector('[data-testid="login-page"]')).not.toBeNull()
  })

  it("register labels its fields and has one h1", () => {
    const { container } = render(
      <Register setCurrentView={() => {}} storeName="Maison" />
    )
    for (const [text, id] of [
      ["First name", "first-name-input"],
      ["Last name", "last-name-input"],
      ["Email", "email-input"],
      ["Password", "password-input"],
    ]) {
      expect(labelled(container, text).getAttribute("data-testid")).toBe(id)
    }
    expect(container.querySelectorAll("h1")).toHaveLength(1)
    expect(
      container.querySelector('[data-testid="register-page"]')
    ).not.toBeNull()
  })

  it("forgot password labels its email field and has one h1", () => {
    const { container } = render(<ForgotPassword />)
    labelled(container, "Email")
    expect(container.querySelectorAll("h1")).toHaveLength(1)
  })

  it("forgot password announces an unavailable service as an alert", () => {
    const { container } = render(<ForgotPassword available={false} />)
    expect(container.querySelector('[role="alert"]')).not.toBeNull()
  })

  it("reset password labels its field and has one h1", () => {
    const { container } = render(<ResetPassword token="t" email="a@b.co" />)
    labelled(container, "New password")
    expect(container.querySelectorAll("h1")).toHaveLength(1)
  })

  it("reset password announces an invalid link as an alert", () => {
    const { container } = render(<ResetPassword />)
    expect(container.querySelector('[role="alert"]')).not.toBeNull()
  })

  it("verify account has one h1", () => {
    const { container } = render(<VerifyAccount />)
    expect(container.querySelectorAll("h1")).toHaveLength(1)
  })
})
