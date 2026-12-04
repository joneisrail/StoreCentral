// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, userEvent } from "../../../../test/render"
import OptionSelect from "./option-select"

const option = {
  id: "opt_size",
  title: "Size",
  values: [{ value: "50ml" }, { value: "100ml" }],
} as never

afterEach(cleanup)

const buttons = () =>
  Array.from(
    document.querySelectorAll("[data-testid=option-button]")
  ) as HTMLButtonElement[]

describe("OptionSelect", () => {
  it("renders 44px token-styled toggle buttons with aria-pressed", () => {
    render(
      <OptionSelect
        option={option}
        current="100ml"
        updateOption={() => {}}
        title="Size"
        disabled={false}
      />
    )
    const [first, second] = buttons()
    expect(first.type).toBe("button")
    expect(first.className).toContain("min-h-[44px]")
    expect(first.className).toContain("focus-visible:ring-gold-deep")
    expect(first.getAttribute("aria-pressed")).toBe("false")
    expect(first.className).toContain("border-line-strong")
    expect(second.getAttribute("aria-pressed")).toBe("true")
    expect(second.className).toContain("bg-charcoal")
  })

  it("reports the clicked value", async () => {
    const updateOption = vi.fn()
    render(
      <OptionSelect
        option={option}
        current={undefined}
        updateOption={updateOption}
        title="Size"
        disabled={false}
      />
    )
    await userEvent.click(buttons()[0])
    expect(updateOption).toHaveBeenCalledWith("opt_size", "50ml")
  })
})
