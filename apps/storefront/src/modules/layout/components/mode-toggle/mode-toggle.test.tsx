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
    document.documentElement.classList.add("dark")
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    delete document.documentElement.dataset.mode
    document.documentElement.classList.remove("dark")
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

  it("toggles the dark class on <html> together with the attribute", async () => {
    render(<ModeToggle />)
    expect(document.documentElement.classList.contains("dark")).toBe(true)
    await userEvent.click(button())
    expect(document.documentElement.classList.contains("dark")).toBe(false)
    await userEvent.click(button())
    expect(document.documentElement.classList.contains("dark")).toBe(true)
  })

  it("keeps two mounted toggles in sync", async () => {
    render(
      <>
        <ModeToggle />
        <ModeToggle />
      </>
    )
    const all = () =>
      Array.from(
        document.querySelectorAll('[data-testid="mode-toggle"]')
      ) as HTMLButtonElement[]
    expect(all().map((b) => b.getAttribute("aria-label"))).toEqual([
      "Switch to light mode",
      "Switch to light mode",
    ])
    await userEvent.click(all()[0])
    await act(async () => {})
    expect(all().map((b) => b.getAttribute("aria-label"))).toEqual([
      "Switch to dark mode",
      "Switch to dark mode",
    ])
  })

  it("renders dark on the server regardless of the document", async () => {
    const { renderToString } = await import("react-dom/server")
    document.documentElement.dataset.mode = "light"
    expect(renderToString(<ModeToggle />)).toContain("Switch to light mode")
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
