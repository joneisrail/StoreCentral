// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const resetPasswordAction = vi.fn()
vi.mock("@lib/data/account-actions", () => ({
  resetPasswordAction: (...args: unknown[]) => resetPasswordAction(...args),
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

import ResetPassword from "./index"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const submit = async (container: HTMLElement, password: string) => {
  const input = container.querySelector(
    "input[name=password]"
  ) as HTMLInputElement
  await userEvent.type(input, password)
  const button = container.querySelector(
    "button[type=submit]"
  ) as HTMLButtonElement
  await act(async () => {
    button.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true })
    )
  })
  return button
}

describe("ResetPassword", () => {
  it("shows the invalid text without token and email, and no form", () => {
    const { container } = render(<ResetPassword />)
    expect(container.textContent).toContain(
      "This reset link is invalid or has expired. Request a new one."
    )
    expect(container.querySelector("form")).toBeNull()
    expect(
      container.querySelector('a[href="/account/forgot-password"]')
    ).not.toBeNull()
  })

  it("rejects a short password before any request", async () => {
    const { container } = render(<ResetPassword token="t" email="a@b.co" />)
    await submit(container, "short")
    expect(resetPasswordAction).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Choose a password of at least 8 characters."
    )
  })

  it("submits and shows success with a sign-in link", async () => {
    resetPasswordAction.mockResolvedValue({ ok: true })
    const { container } = render(<ResetPassword token="t" email="a@b.co" />)
    await submit(container, "longenough")
    expect(resetPasswordAction).toHaveBeenCalledWith(
      "t",
      "a@b.co",
      "longenough"
    )
    expect(container.textContent).toContain("Your password has been updated.")
    expect(container.querySelector('a[href="/account"]')).not.toBeNull()
  })

  it("shows the invalid text when the token is rejected", async () => {
    resetPasswordAction.mockResolvedValue({
      ok: false,
      code: "reset_invalid",
      error: "This reset link is invalid or has expired. Request a new one.",
    })
    const { container } = render(<ResetPassword token="t" email="a@b.co" />)
    await submit(container, "longenough")
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "This reset link is invalid or has expired. Request a new one."
    )
  })

  it("disables the button while pending", async () => {
    let finish: (value: unknown) => void = () => {}
    resetPasswordAction.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      })
    )
    const { container } = render(<ResetPassword token="t" email="a@b.co" />)
    const button = await submit(container, "longenough")
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(button.disabled).toBe(true)
    await act(async () => {
      finish({ ok: true })
    })
  })
})
