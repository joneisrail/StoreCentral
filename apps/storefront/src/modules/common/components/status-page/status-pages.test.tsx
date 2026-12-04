// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import { cleanup, render, userEvent } from "../../../../test/render"

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string
    children: React.ReactNode
    className?: string
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}))

import RootNotFound from "../../../../app/not-found"
import MainNotFound from "../../../../app/[countryCode]/(main)/not-found"
import CartNotFound from "../../../../app/[countryCode]/(main)/cart/not-found"
import CheckoutNotFound from "../../../../app/[countryCode]/(checkout)/not-found"
import MainError from "../../../../app/[countryCode]/(main)/error"

afterEach(cleanup)

const hrefs = (root: HTMLElement) =>
  Array.from(root.querySelectorAll("a")).map((a) => a.getAttribute("href"))

describe("404 pages", () => {
  const pages: Array<[string, () => React.ReactElement]> = [
    ["root", () => <RootNotFound />],
    ["main", () => <MainNotFound />],
    ["cart", () => <CartNotFound />],
  ]

  it.each(pages)("%s renders one h1 and Shop and Home links", (_n, page) => {
    const { container } = render(page())
    const h1s = container.querySelectorAll("h1")
    expect(h1s).toHaveLength(1)
    expect(h1s[0].textContent).toBe("Page not found")
    expect(hrefs(container)).toEqual(["/store", "/"])
    expect(container.querySelectorAll("a")[0].textContent).toBe("Shop")
    expect(container.querySelectorAll("a")[1].textContent).toBe("Home")
  })

  it("checkout renders one h1 and Shop and Home links", async () => {
    const { container } = render(await CheckoutNotFound())
    expect(container.querySelectorAll("h1")).toHaveLength(1)
    expect(hrefs(container)).toEqual(["/store", "/"])
  })

  it("uses a 72px header offset and the neutral line", () => {
    const { container } = render(<MainNotFound />)
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "min-h-[calc(100vh-72px)]"
    )
    expect(container.textContent).toContain(
      "The page you are looking for does not exist."
    )
  })
})

describe("error pages", () => {
  it("segment error renders one h1 and Try again calls reset", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const reset = vi.fn()
    const { container } = render(
      <MainError
        error={Object.assign(new Error("secret detail"), { digest: "d1" })}
        reset={reset}
      />
    )
    expect(container.querySelectorAll("h1")).toHaveLength(1)
    expect(container.textContent).not.toContain("secret detail")
    const button = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === "Try again"
    ) as HTMLButtonElement
    await userEvent.click(button)
    expect(reset).toHaveBeenCalledTimes(1)
    expect(hrefs(container)).toEqual(["/"])
  })
})
