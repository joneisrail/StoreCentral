// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"

import PromoBanners from "./index"

afterEach(cleanup)

describe("PromoBanners", () => {
  it("renders a lazy optimised image in a 16/9 box with the content alt", () => {
    const { container } = render(
      <PromoBanners
        promos={[
          {
            id: "p1",
            title: "Sale",
            href: "/sale",
            ctaLabel: "Shop",
            image: { src: "/p.jpg", alt: "A sale" },
          } as never,
        ]}
      />
    )
    const img = container.querySelector("img") as HTMLImageElement
    expect(img.getAttribute("alt")).toBe("A sale")
    expect(img.getAttribute("loading")).toBe("lazy")
    expect(img.getAttribute("fetchpriority")).toBeNull()
    expect(img.getAttribute("srcset")).toContain("/_next/image")
    expect(img.getAttribute("sizes")).toBe("(min-width: 1024px) 768px, 100vw")
    expect(container.querySelector(".aspect-\\[16\\/9\\]")).not.toBeNull()
  })

  it("renders no image without one", () => {
    const { container } = render(
      <PromoBanners
        promos={[{ id: "p1", title: "S", href: "/s", ctaLabel: "Go" } as never]}
      />
    )
    expect(container.querySelector("img")).toBeNull()
  })

  const make = (n: number) =>
    Array.from(
      { length: n },
      (_, i) =>
        ({
          id: `p${i}`,
          title: `T${i}`,
          href: "/s",
          ctaLabel: "Go",
          image: { src: "/p.jpg", alt: `A${i}` },
        } as never)
    )

  it("centres a single promo at max-w-3xl with a matching sizes hint", () => {
    const { container } = render(<PromoBanners promos={make(1)} />)
    const ul = container.querySelector("ul")!
    expect(ul.querySelectorAll(":scope > li")).toHaveLength(1)
    expect(ul.className).toContain("small:max-w-3xl")
    expect(ul.className).toContain("small:mx-auto")
    expect(ul.className).not.toContain("small:grid-cols-2")
    expect(container.querySelector("img")!.getAttribute("sizes")).toBe(
      "(min-width: 1024px) 768px, 100vw"
    )
  })

  it("uses two columns for two promos", () => {
    const { container } = render(<PromoBanners promos={make(2)} />)
    const ul = container.querySelector("ul")!
    expect(ul.querySelectorAll(":scope > li")).toHaveLength(2)
    expect(ul.className).toContain("small:grid-cols-2")
    expect(ul.className).toContain(
      "small:[&>li:last-child:nth-child(odd)]:col-span-2"
    )
  })

  it("uses three columns for three promos with a one-third sizes hint", () => {
    const { container } = render(<PromoBanners promos={make(3)} />)
    const ul = container.querySelector("ul")!
    expect(ul.querySelectorAll(":scope > li")).toHaveLength(3)
    expect(ul.className).toContain("small:grid-cols-3")
    expect(ul.className).not.toContain("small:grid-cols-2")
    expect(container.querySelector("img")!.getAttribute("sizes")).toBe(
      "(min-width: 1440px) 448px, (min-width: 1024px) 33vw, 100vw"
    )
  })

  it("lets an odd last card span both columns for five promos", () => {
    const { container } = render(<PromoBanners promos={make(5)} />)
    const ul = container.querySelector("ul")!
    expect(ul.querySelectorAll(":scope > li")).toHaveLength(5)
    expect(ul.className).toContain("small:grid-cols-2")
  })

  it("has no dead underline-offset on the CTA", () => {
    const { container } = render(<PromoBanners promos={make(1)} />)
    expect(container.querySelector("a")!.className).not.toContain(
      "underline-offset"
    )
  })
})
