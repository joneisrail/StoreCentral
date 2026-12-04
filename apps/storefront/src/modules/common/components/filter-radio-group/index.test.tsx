// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, userEvent } from "../../../../test/render"
import FilterRadioGroup from "./index"

afterEach(cleanup)

const items = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
]

const radios = () =>
  Array.from(
    document.querySelectorAll("input[type=radio]")
  ) as HTMLInputElement[]

describe("FilterRadioGroup", () => {
  it("checks the radio for the current value and keeps it focusable", () => {
    render(
      <FilterRadioGroup
        title="Sort by"
        items={items}
        value="b"
        handleChange={() => {}}
      />
    )
    const [a, b] = radios()
    expect(a.checked).toBe(false)
    expect(b.checked).toBe(true)
    for (const r of radios()) {
      expect(r.className).toContain("sr-only")
      expect(r.className).not.toContain("hidden")
    }
    expect(a.name).not.toBe("")
    expect(a.name).toBe(b.name)
  })

  it("calls handleChange when a radio changes", async () => {
    const handleChange = vi.fn()
    render(
      <FilterRadioGroup
        title="Sort by"
        items={items}
        value="b"
        handleChange={handleChange}
      />
    )
    await userEvent.click(radios()[0])
    expect(handleChange).toHaveBeenCalledWith("a")
  })

  it("marks the selected label charcoal with a gold-deep underline", () => {
    render(
      <FilterRadioGroup
        title="Sort by"
        items={items}
        value="a"
        handleChange={() => {}}
      />
    )
    const labels = Array.from(
      document.querySelectorAll("[data-testid=radio-label]")
    ) as HTMLElement[]
    expect(labels[0].getAttribute("data-active")).toBe("true")
    expect(labels[0].className).toContain("!text-charcoal")
    expect(labels[0].className).toContain("decoration-gold-deep")
    expect(labels[1].className).not.toContain("decoration-gold-deep")
  })

  it("shows the focus ring on the row", () => {
    render(
      <FilterRadioGroup
        title="Sort by"
        items={items}
        value="a"
        handleChange={() => {}}
      />
    )
    expect(radios()[0].closest("div.rounded-soft")?.className).toContain(
      "has-[:focus-visible]:ring-gold-deep"
    )
  })
})
