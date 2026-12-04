// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"

import Statement from "./index"

afterEach(cleanup)

describe("Statement", () => {
  it.each([[null], [{ text: "" }], [{ text: "   \n " }]])(
    "renders nothing for %j",
    (statement) => {
      const { container } = render(<Statement statement={statement} />)
      expect(container.innerHTML).toBe("")
    }
  )

  it("renders the text as a quote with its attribution", () => {
    const { container } = render(
      <Statement statement={{ text: "Scent is memory.", attribution: "The House" }} />
    )
    expect(container.querySelector("blockquote")?.textContent).toContain(
      "Scent is memory."
    )
    expect(container.querySelector("figcaption")?.textContent).toContain(
      "The House"
    )
  })

  it("omits the attribution when absent", () => {
    const { container } = render(<Statement statement={{ text: "Hello" }} />)
    expect(container.querySelector("figcaption")).toBeNull()
  })

  it("escapes HTML in the text", () => {
    const { container } = render(
      <Statement statement={{ text: "a <b>bold</b> claim" }} />
    )
    expect(container.querySelector("b")).toBeNull()
    expect(container.querySelector("blockquote")?.textContent).toContain(
      "<b>bold</b>"
    )
  })
})
