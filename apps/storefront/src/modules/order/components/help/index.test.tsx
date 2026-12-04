// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

const sitePageMock = vi.hoisted(() => ({ contact: null as string | null }))
vi.mock("@lib/content/site-pages", () => ({
  getSitePageHref: (key: string) =>
    key === "contact" ? sitePageMock.contact : null,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) => <a href={href}>{children}</a>,
}))
vi.mock("@modules/common/components/ui", () => ({
  Heading: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}))

import Help from "./index"

afterEach(() => {
  cleanup()
  sitePageMock.contact = null
})

describe("Help", () => {
  it("renders nothing by default", () => {
    const { container } = render(<Help />)
    expect(container.innerHTML).toBe("")
  })

  it("renders the contact links when contact is set", () => {
    sitePageMock.contact = "/contact"
    const { container } = render(<Help />)
    expect(container.textContent).toContain("Need help?")
    expect(container.querySelector('a[href="/contact"]')?.textContent).toBe(
      "Contact"
    )
  })
})
