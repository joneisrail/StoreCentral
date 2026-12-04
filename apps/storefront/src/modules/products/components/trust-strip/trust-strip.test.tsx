// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"
import TrustStrip from "./index"

afterEach(cleanup)

describe("TrustStrip", () => {
  it("renders nothing for an empty list", () => {
    const { container } = render(<TrustStrip items={[]} />)
    expect(container.innerHTML).toBe("")
  })

  it("renders one item", () => {
    const { container } = render(<TrustStrip items={[{ title: "A" }]} />)
    expect(container.querySelectorAll("[data-testid='trust-item']")).toHaveLength(1)
  })

  it("renders four items with their text", () => {
    const { container } = render(
      <TrustStrip
        items={[1, 2, 3, 4].map((n) => ({ title: `T${n}`, text: `X${n}` }))}
      />
    )
    expect(container.querySelectorAll("[data-testid='trust-item']")).toHaveLength(4)
    expect(container.textContent).toContain("X3")
  })

  it("escapes text", () => {
    const { container } = render(
      <TrustStrip items={[{ title: "A", text: "<b>bold</b>" }]} />
    )
    expect(container.querySelector("b")).toBeNull()
    expect(container.textContent).toContain("<b>bold</b>")
  })
})
