// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, userEvent } from "../../../../test/render"
import SearchPagination from "./pagination"

const refine = vi.fn()
let state = { pages: [0, 1, 2], currentRefinement: 1, nbPages: 3 }

vi.mock("react-instantsearch", () => ({
  usePagination: () => ({ ...state, refine }),
}))

afterEach(cleanup)

describe("SearchPagination", () => {
  it("marks only the current page with aria-current=page", () => {
    state = { pages: [0, 1, 2], currentRefinement: 1, nbPages: 3 }
    render(<SearchPagination />)

    const current = document.querySelectorAll('[aria-current="page"]')
    expect(current).toHaveLength(1)
    expect(current[0].getAttribute("aria-label")).toBe("Page 2")
    expect(current[0].className).toContain("border")
  })

  it("refines to the clicked page and renders nothing for one page", async () => {
    state = { pages: [0, 1, 2], currentRefinement: 1, nbPages: 3 }
    render(<SearchPagination />)
    await userEvent.click(document.querySelector('[aria-label="Page 3"]') as HTMLElement)
    expect(refine).toHaveBeenCalledWith(2)

    cleanup()
    state = { pages: [0], currentRefinement: 0, nbPages: 1 }
    render(<SearchPagination />)
    expect(document.querySelector("nav")).toBeNull()
  })
})
