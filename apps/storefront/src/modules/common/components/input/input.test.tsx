// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"

import { act, cleanup, render } from "../../../../test/render"
import Input from "./index"

afterEach(cleanup)

describe("Input", () => {
  it("associates the label with the field so the field has an accessible name", () => {
    const { container } = render(
      <Input label="Email" name="email" type="email" required />
    )
    const field = container.querySelector("input")!
    const label = container.querySelector("label")!
    expect(field.id).toBeTruthy()
    expect(label.htmlFor).toBe(field.id)
  })

  it("gives two inputs with the same name different ids", () => {
    const { container } = render(
      <>
        <Input label="First" name="first_name" />
        <Input label="Second" name="first_name" />
      </>
    )
    const [a, b] = Array.from(container.querySelectorAll("input"))
    expect(a.id).not.toBe(b.id)
  })

  it("keeps an id passed by the caller", () => {
    const { container } = render(<Input label="Email" name="email" id="mine" />)
    expect(container.querySelector("input")!.id).toBe("mine")
    expect(container.querySelector("label")!.htmlFor).toBe("mine")
  })

  it("names the show-password button and reflects its state", () => {
    const { container } = render(
      <Input label="Password" name="password" type="password" />
    )
    const toggle = container.querySelector("button")!
    expect(toggle.getAttribute("aria-label")).toBe("Show password")
    expect(toggle.getAttribute("aria-pressed")).toBe("false")
    act(() => {
      toggle.click()
    })
    expect(toggle.getAttribute("aria-label")).toBe("Hide password")
    expect(toggle.getAttribute("aria-pressed")).toBe("true")
  })
})
