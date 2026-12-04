// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import { EMPTY_FINDER_STATE } from "@lib/util/finder-state"

import { cleanup, render } from "../../../../test/render"
import FinderForm from "./index"

afterEach(cleanup)

describe("finder form", () => {
  it("keeps its labelled controls and no submit button, so Enter cannot reload", () => {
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

    expect(container.querySelector("button[type='submit']")).toBeNull()
    expect(container.querySelector("input[type='submit']")).toBeNull()
    const form = container.querySelector("form") as HTMLFormElement
    const submitted = new Event("submit", { bubbles: true, cancelable: true })
    form.dispatchEvent(submitted)
    expect(submitted.defaultPrevented).toBe(true)
    expect(container.querySelectorAll("[data-testid^='finder-family-']")).toHaveLength(12)
  })
})
