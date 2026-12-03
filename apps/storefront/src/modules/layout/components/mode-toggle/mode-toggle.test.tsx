// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { act, cleanup, render, userEvent } from "../../../../test/render"
import ModeToggle from "./index"

const button = () =>
  document.querySelector('[data-testid="mode-toggle"]') as HTMLButtonElement

const clearCookie = () => {
  document.cookie = "sc-mode=; Path=/; Max-Age=0"
}

describe("ModeToggle", () => {
  beforeEach(() => {
    clearCookie()
    document.documentElement.dataset.mode = "dark"
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    delete document.documentElement.dataset.mode
    clearCookie()
  })

  it("says it will switch to light when the page is dark", () => {
    render(<ModeToggle />)
    expect(button().getAttribute("aria-label")).toBe("Switch to light mode")
  })

  it("switches dark to light and writes the cookie", async () => {
    render(<ModeToggle />)
    await userEvent.click(button())
    expect(document.documentElement.dataset.mode).toBe("light")
    expect(button().getAttribute("aria-label")).toBe("Switch to dark mode")
    expect(document.cookie).toContain("sc-mode=light")
  })

  it("switches light back to dark", async () => {
    document.documentElement.dataset.mode = "light"
    render(<ModeToggle />)
    expect(button().getAttribute("aria-label")).toBe("Switch to dark mode")
    await userEvent.click(button())
    expect(document.documentElement.dataset.mode).toBe("dark")
    expect(button().getAttribute("aria-label")).toBe("Switch to light mode")
    expect(document.cookie).toContain("sc-mode=dark")
  })

  it("is a plain button with no aria-pressed and a 44px target", () => {
    render(<ModeToggle className="extra" />)
    const el = button()
    expect(el.tagName).toBe("BUTTON")
    expect(el.getAttribute("type")).toBe("button")
    expect(el.hasAttribute("aria-pressed")).toBe(false)
    expect(el.className).toContain("min-h-[44px]")
    expect(el.className).toContain("min-w-[44px]")
    expect(el.className).toContain("extra")
    expect(el.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true")
  })

  it("still flips the attribute when the cookie write throws", async () => {
    vi.spyOn(document, "cookie", "set").mockImplementation(() => {
      throw new Error("blocked")
    })
    render(<ModeToggle />)
    await act(async () => {
      button().click()
    })
    expect(document.documentElement.dataset.mode).toBe("light")
  })
})
