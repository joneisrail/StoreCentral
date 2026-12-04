// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import BrandRibbon from "./index"

afterEach(cleanup)

const make = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    name: `Brand ${i}`,
    handle: `brand-${i}`,
    imageUrl: null,
  }))

const visibleLinks = (c: HTMLElement) =>
  Array.from(c.querySelectorAll("a")).filter(
    (a) => !a.closest("[aria-hidden='true']")
  )

describe("BrandRibbon", () => {
  it("renders nothing for an empty list", () => {
    const { container } = render(<BrandRibbon brands={[]} />)
    expect(container.firstChild).toBeNull()
  })

  it("renders one link and no duplicate copy for one brand", () => {
    const { container } = render(<BrandRibbon brands={make(1)} />)
    expect(container.querySelectorAll("a")).toHaveLength(1)
    expect(container.querySelector("[aria-hidden='true'] a")).toBeNull()
    expect(container.innerHTML).not.toContain("animate-[")
  })

  it("does not duplicate or animate two brands", () => {
    const { container } = render(<BrandRibbon brands={make(2)} />)
    expect(container.querySelectorAll("a")).toHaveLength(2)
    expect(
      container.querySelector('[data-testid="brand-ribbon-copy"]')
    ).toBeNull()
  })

  it("duplicates 5 brands once in an aria-hidden copy with untabbable links", () => {
    const { container } = render(<BrandRibbon brands={make(5)} />)
    expect(visibleLinks(container)).toHaveLength(5)
    const copy = container.querySelector('[data-testid="brand-ribbon-copy"]')!
    expect(copy.getAttribute("aria-hidden")).toBe("true")
    const copyLinks = Array.from(copy.querySelectorAll("a"))
    expect(copyLinks).toHaveLength(5)
    copyLinks.forEach((a) => expect(a.getAttribute("tabindex")).toBe("-1"))
    expect(copy.className).toContain("motion-reduce:hidden")
  })

  it("links each visible brand to its category", () => {
    const { container } = render(<BrandRibbon brands={make(5)} />)
    expect(visibleLinks(container).map((a) => a.getAttribute("href"))).toEqual(
      make(5).map((b) => `/categories/${b.handle}`)
    )
  })

  it("animates only under motion-safe and pauses on hover and focus", () => {
    const { container } = render(<BrandRibbon brands={make(4)} />)
    const track = container.querySelector("[class*='marquee']")!
    const classes = Array.from(track.classList)
    expect(classes).toContain(
      "motion-safe:animate-[marquee_40s_linear_infinite]"
    )
    expect(classes.filter((c) => /^animate-/.test(c))).toHaveLength(0)
    expect(classes.join(" ")).toContain(
      "group-hover:[animation-play-state:paused]"
    )
    expect(classes.join(" ")).toContain(
      "group-focus-within:[animation-play-state:paused]"
    )
    expect(container.querySelector("nav")!.className).toContain(
      "overflow-hidden"
    )
  })

  it("marks glyph separators decorative", () => {
    const { container } = render(<BrandRibbon brands={make(3)} />)
    const glyphs = container.querySelectorAll("li > span")
    expect(glyphs.length).toBeGreaterThan(0)
    glyphs.forEach((g) => expect(g.getAttribute("aria-hidden")).toBe("true"))
  })

  it("wraps the visible list and unfixes widths under reduced motion", () => {
    const { container } = render(<BrandRibbon brands={make(5)} />)
    const list = container.querySelector('[data-testid="brand-ribbon-list"]')!
    const cls = list.className
    expect(cls).toContain("motion-reduce:flex-wrap")
    expect(cls).toContain("motion-reduce:justify-center")
    expect(cls).toContain("motion-reduce:min-w-0")
    expect(cls).toContain("motion-reduce:w-full")
    const track = list.parentElement!
    expect(track.className).toContain("motion-reduce:w-full")
  })

  it("makes both halves identical and at least viewport wide", () => {
    const { container } = render(<BrandRibbon brands={make(3)} />)
    const list = container.querySelector('[data-testid="brand-ribbon-list"]')!
    const copy = container.querySelector('[data-testid="brand-ribbon-copy"]')!
    expect(list.className).toContain("min-w-[100vw]")
    expect(copy.className).toContain("min-w-[100vw]")
    expect(list.children).toHaveLength(copy.children.length)
    expect(list.textContent).toBe(copy.textContent)
  })

  it("lets a long brand name in the static list wrap", () => {
    const brands = [{ ...make(1)[0], name: "x".repeat(200) }]
    const { container } = render(<BrandRibbon brands={brands} />)
    const li = container.querySelector("li")!
    const a = container.querySelector("a")!
    expect(li.className).toContain("min-w-0")
    expect(li.className).toContain("max-w-full")
    expect(a.className).toContain("break-words")
    expect(a.className).toContain("max-w-full")
  })

  it("shows the static wrapped layout while a link has keyboard focus", () => {
    const { container } = render(<BrandRibbon brands={make(5)} />)
    const F = "group-has-[:focus-visible]:"
    const track = container.querySelector("[class*='marquee']")!
    expect(track.className).toContain(`${F}animate-none`)
    expect(track.className).toContain(`${F}w-full`)
    const list = container.querySelector('[data-testid="brand-ribbon-list"]')!
    for (const c of [
      "w-full",
      "min-w-0",
      "flex-initial",
      "flex-wrap",
      "justify-center",
    ]) {
      expect(list.className).toContain(`${F}${c}`)
    }
    const copy = container.querySelector('[data-testid="brand-ribbon-copy"]')!
    expect(copy.className).toContain(`${F}hidden`)
    container.querySelectorAll("li").forEach((li) => {
      expect(li.className).toContain(`${F}flex-initial`)
    })
    const lastGlyph = list.querySelector("li:last-child > span")!
    expect(lastGlyph.className).toContain(`${F}hidden`)
    expect(container.querySelector("nav")!.className).toContain("group")
    expect(container.querySelector("nav")!.className).not.toContain(
      "group-focus"
    )
  })
})
