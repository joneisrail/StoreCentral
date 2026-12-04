// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import { cleanup, render } from "../../../../test/render"

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string
    children: React.ReactNode
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import FamilyTile from "./index"

afterEach(cleanup)

describe("family tile", () => {
  it("keeps a 44px target and an ivory focus ring offset", () => {
    const { container } = render(
      <FamilyTile family={{ slug: "fresh", label: "Fresh" } as never} count={2} />
    )
    const tile = container.querySelector("[data-testid='family-tile']")!
    expect(tile.className).toContain("min-h-[44px]")
    expect(tile.className).toContain("focus-visible:ring-offset-ivory")
    expect(tile.className).toContain("rounded-soft")
    expect(tile.getAttribute("href")).toContain("/fragrance/fresh")
  })
})
