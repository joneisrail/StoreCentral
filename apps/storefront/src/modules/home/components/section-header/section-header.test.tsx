// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

import SectionHeader from "./index"

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string
    children: React.ReactNode
  }) => <a href={href}>{children}</a>,
}))

afterEach(cleanup)

describe("SectionHeader", () => {
  it("renders the title as h2 by default", () => {
    const { container } = render(<SectionHeader title="New" />)
    expect(container.querySelector("h2")?.textContent).toBe("New")
  })

  it("renders the title as h3 when asked", () => {
    const { container } = render(<SectionHeader title="New" as="h3" />)
    expect(container.querySelector("h3")?.textContent).toBe("New")
    expect(container.querySelector("h2")).toBeNull()
  })

  it("renders the eyebrow only when provided", () => {
    const { container, rerender } = render(<SectionHeader title="T" />)
    expect(container.querySelector("p")).toBeNull()
    rerender(<SectionHeader title="T" eyebrow="Just in" />)
    expect(container.querySelector("p")?.textContent).toBe("Just in")
  })

  it("renders the link only when href is set", () => {
    const { container, rerender } = render(<SectionHeader title="T" />)
    expect(container.querySelector("a")).toBeNull()
    rerender(<SectionHeader title="T" href="/store" />)
    const link = container.querySelector("a")
    expect(link?.textContent).toBe("View all")
    expect(link?.getAttribute("href")).toBe("/store")
    rerender(<SectionHeader title="T" href="/store" linkLabel="See more" />)
    expect(container.querySelector("a")?.textContent).toBe("See more")
  })

  it("renders a decorative hairline", () => {
    const { container } = render(<SectionHeader title="T" />)
    const line = container.querySelector('[data-testid="section-hairline"]')
    expect(line?.tagName).toBe("SPAN")
    expect(line?.getAttribute("aria-hidden")).toBe("true")
  })
})
