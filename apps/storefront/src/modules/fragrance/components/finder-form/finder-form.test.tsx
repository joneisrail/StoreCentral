// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import { EMPTY_FINDER_STATE } from "@lib/util/finder-state"

import { cleanup, render } from "../../../../test/render"
import FinderForm from "./index"

afterEach(cleanup)

describe("finder form", () => {
  it("keeps its labelled controls and a 44px Show results submit button", () => {
    const { container } = render(
      <FinderForm state={EMPTY_FINDER_STATE} onChange={vi.fn()} />
    )
    const legends = Array.from(container.querySelectorAll("legend")).map(
      (l) => l.textContent
    )
    expect(legends).toEqual(["Fragrance family", "Gender"])

    const checkbox = container.querySelector(
      "[data-testid='finder-in-stock']"
    ) as HTMLInputElement
    expect(checkbox.closest("label")?.textContent).toBe("In stock only")

    const submit = container.querySelector(
      "button[type='submit']"
    ) as HTMLButtonElement
    expect(submit.textContent).toBe("Show results")
    expect(submit.className).toContain("min-h-[44px]")
    expect(container.querySelectorAll("[data-testid^='finder-family-']")).toHaveLength(12)
  })
})
