// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const requestPasswordResetAction = vi.fn()
vi.mock("@lib/data/account-actions", () => ({
  requestPasswordResetAction: (...args: unknown[]) =>
    requestPasswordResetAction(...args),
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

import ForgotPassword from "./index"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const submit = async (container: HTMLElement, email: string) => {
  const input = container.querySelector("input[name=email]") as HTMLInputElement
  await userEvent.type(input, email)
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

describe("ForgotPassword", () => {
  it("shows the fixed sent text and calls the action with the email", async () => {
    requestPasswordResetAction.mockResolvedValue({
      ok: true,
      message:
        "If an account exists for that email, a reset link is on its way.",
    })
    const { container } = render(<ForgotPassword />)
    await submit(container, "a@b.co")
    expect(requestPasswordResetAction).toHaveBeenCalledWith("a@b.co")
    expect(container.textContent).toContain(
      "If an account exists for that email, a reset link is on its way."
    )
  })

  it("shows the unavailable text on failure", async () => {
    requestPasswordResetAction.mockResolvedValue({
      ok: false,
      code: "reset_unavailable",
      error:
        "Password recovery is not available right now. Please try again later.",
    })
    const { container } = render(<ForgotPassword />)
    await submit(container, "a@b.co")
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Password recovery is not available right now. Please try again later."
    )
  })

  it("disables the button while pending", async () => {
    let finish: (value: unknown) => void = () => {}
    requestPasswordResetAction.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      })
    )
    const { container } = render(<ForgotPassword />)
    const button = await submit(container, "a@b.co")
    expect(button.disabled).toBe(true)
    await act(async () => {
      finish({ ok: true, message: "done" })
    })
    expect(container.querySelector("button[type=submit]")).toBeNull()
    expect(container.textContent).toContain("done")
  })

  it("shows the unavailable text instead of the form when not available", () => {
    const { container } = render(<ForgotPassword available={false} />)
    expect(container.querySelector("form")).toBeNull()
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Password recovery is not available right now. Please try again later."
    )
  })
})
