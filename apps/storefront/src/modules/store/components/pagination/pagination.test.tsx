// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, userEvent } from "../../../../test/render"
import { Pagination } from "./index"

const push = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/us/categories/lattafa",
  useSearchParams: () => new URLSearchParams("view=list"),
}))

afterEach(() => {
  cleanup()
  push.mockReset()
})

describe("legacy Pagination", () => {
  it("is a labelled nav of 44px page buttons with the current page marked", () => {
    render(<Pagination page={2} totalPages={3} data-testid="pager" />)

    const nav = document.querySelector("nav")
    expect(nav?.getAttribute("aria-label")).toBe("Pagination")
    expect(nav?.querySelector("[data-testid=pager]")).not.toBeNull()
    const buttons = Array.from(document.querySelectorAll("button"))
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Page 1",
      "Page 2",
      "Page 3",
    ])
    expect(buttons[1].getAttribute("aria-current")).toBe("page")
    expect(buttons[1].className).toContain("bg-charcoal")
    expect(buttons[0].getAttribute("aria-current")).toBeNull()
    expect(buttons[0].className).toContain("h-11 min-w-[44px]")
    expect(buttons[0].className).toContain("focus-visible:ring-gold-deep")
  })

  it("navigates keeping the other params", async () => {
    render(<Pagination page={1} totalPages={3} />)
    await userEvent.click(
      document.querySelector("[aria-label='Page 3']") as Element
    )
    expect(push).toHaveBeenCalledWith("/us/categories/lattafa?view=list&page=3")
  })
})
