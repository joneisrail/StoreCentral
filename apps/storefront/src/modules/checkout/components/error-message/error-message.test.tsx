// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"
import ErrorMessage from "./index"

afterEach(cleanup)

describe("ErrorMessage", () => {
  it("renders the given text as an alert", () => {
    render(<ErrorMessage error="Fixed text." data-testid="err" />)
    const el = document.querySelector('[data-testid="err"]')
    expect(el?.getAttribute("role")).toBe("alert")
    expect(el?.textContent).toBe("Fixed text.")
  })

  it("renders nothing without an error", () => {
    const { container } = render(<ErrorMessage error={null} />)
    expect(container.innerHTML).toBe("")
  })
})
