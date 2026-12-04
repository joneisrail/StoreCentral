// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"

import Radio from "./index"

afterEach(cleanup)

describe("Radio", () => {
  it("is a decorative, non-interactive indicator", () => {
    render(<Radio checked />)
    const root = document.querySelector('[data-testid="radio-button"]')!
    expect(root.getAttribute("aria-hidden")).toBe("true")
    expect(document.querySelector("button")).toBeNull()
    expect(root.getAttribute("data-state")).toBe("checked")
  })

  it("nests only phrasing content (no div inside the span)", () => {
    render(<Radio checked />)
    const root = document.querySelector('[data-testid="radio-button"]')!
    expect(root.querySelector("div")).toBeNull()
    expect(root.className).not.toContain("focus-visible")
  })

  it("shows the inner dot only when checked", () => {
    render(<Radio checked={false} />)
    const root = document.querySelector('[data-testid="radio-button"]')!
    expect(root.getAttribute("data-state")).toBe("unchecked")
    expect(root.querySelectorAll("span")).toHaveLength(1)
  })
})
