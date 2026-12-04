// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  cleanup,
  render as baseRender,
  userEvent,
} from "../../../../test/render"

function render(ui: React.ReactElement) {
  const utils = baseRender(ui)
  return {
    ...utils,
    getByTestId: (id: string) =>
      utils.container.querySelector(`[data-testid="${id}"]`) as HTMLElement,
    getByRole: (role: "button" | "link", o: { name: string }) =>
      Array.from(
        utils.container.querySelectorAll<HTMLElement>(
          role === "button" ? "button" : "a"
        )
      ).find(
        (el) => (el.getAttribute("aria-label") ?? el.textContent) === o.name
      ) as HTMLElement,
  }
}

let pathname = "/us"
let wishlist = 0
vi.mock("next/navigation", () => ({ usePathname: () => pathname }))
vi.mock("@modules/layout/components/nav-icons", () => ({
  useWishlistCount: () => wishlist,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { OPEN_SEARCH_EVENT } from "@modules/layout/components/search/open-event"
import BottomBar from "./index"

afterEach(() => {
  cleanup()
  pathname = "/us"
  wishlist = 0
})

describe("BottomBar", () => {
  it("renders five items with hrefs and a search button", () => {
    const { getByTestId, getByRole } = render(<BottomBar cartCount={0} />)
    const nav = getByTestId("bottom-bar")
    expect(nav.tagName).toBe("NAV")
    expect(nav.getAttribute("aria-label")).toBe("Mobile")
    const hrefs = Array.from(nav.querySelectorAll("a")).map((a: HTMLElement) =>
      a.getAttribute("href")
    )
    expect(hrefs).toEqual(["/", "/store", "/account/wishlist", "/cart"])
    expect(getByRole("button", { name: "Search" })).toBeTruthy()
    expect(nav.children).toHaveLength(5)
  })

  it("is hidden from the small breakpoint up and respects the safe area", () => {
    const { getByTestId } = render(<BottomBar cartCount={0} />)
    const cls = getByTestId("bottom-bar").className
    expect(cls).toContain("small:hidden")
    expect(cls).toContain("env(safe-area-inset-bottom)")
    expect(cls).toContain("fixed inset-x-0 bottom-0 z-40")
  })

  it("marks only the active route with aria-current", () => {
    pathname = "/us/store"
    const { getByTestId } = render(<BottomBar cartCount={0} />)
    const current = getByTestId("bottom-bar").querySelectorAll(
      '[aria-current="page"]'
    )
    expect(current).toHaveLength(1)
    expect(current[0].getAttribute("href")).toBe("/store")
  })

  it("marks Home active only on the root", () => {
    pathname = "/us"
    const root = render(<BottomBar cartCount={0} />)
    expect(
      root.getByTestId("bottom-bar-home").getAttribute("aria-current")
    ).toBe("page")
    root.unmount()
    pathname = "/us/cart"
    const cart = render(<BottomBar cartCount={0} />)
    expect(
      cart.getByTestId("bottom-bar-home").getAttribute("aria-current")
    ).toBeNull()
    expect(
      cart.getByTestId("bottom-bar-cart").getAttribute("aria-current")
    ).toBe("page")
  })

  it("dispatches the open-search event from the Search button", async () => {
    const handler = vi.fn()
    window.addEventListener(OPEN_SEARCH_EVENT, handler)
    const { getByRole } = render(<BottomBar cartCount={0} />)
    await userEvent.click(getByRole("button", { name: "Search" }))
    expect(handler).toHaveBeenCalledTimes(1)
    const detail = (handler.mock.calls[0][0] as CustomEvent).detail
    expect(detail.opener).toBe(getByRole("button", { name: "Search" }))
    window.removeEventListener(OPEN_SEARCH_EVENT, handler)
  })

  it("shows no badges at zero", () => {
    const markup = renderToStaticMarkup(<BottomBar cartCount={0} />)
    expect(markup).not.toContain("bottom-bar-cart-count")
    expect(markup).not.toContain("bottom-bar-wishlist-count")
  })

  it("shows badges and accessible names with counts", () => {
    wishlist = 3
    const { getByTestId, getByRole } = render(<BottomBar cartCount={2} />)
    expect(getByTestId("bottom-bar-cart-count").textContent).toBe("2")
    expect(getByTestId("bottom-bar-wishlist-count").textContent).toBe("3")
    expect(getByRole("link", { name: "Cart, 2 items" })).toBeTruthy()
    expect(getByRole("link", { name: "Wishlist, 3 saved" })).toBeTruthy()
  })
})
