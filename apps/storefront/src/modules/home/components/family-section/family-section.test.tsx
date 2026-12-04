// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

import FamilySection from "./index"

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

afterEach(cleanup)

describe("FamilySection", () => {
  it("renders nothing when counts failed", () => {
    const { container } = render(<FamilySection counts={{ ok: false }} />)
    expect(container.innerHTML).toBe("")
  })

  it("renders nothing when no family has products", () => {
    const { container } = render(
      <FamilySection counts={{ ok: true, counts: {} }} />
    )
    expect(container.innerHTML).toBe("")
  })

  it("renders a tile per family with products, in vocabulary order", () => {
    const { container } = render(
      <FamilySection
        counts={{ ok: true, counts: { Oud: 2, Woody: 5, Fresh: 1, Floral: 0 } }}
      />
    )
    expect(container.querySelector("h2")?.textContent).toBe(
      "Shop by fragrance family"
    )
    const tiles = container.querySelectorAll('[data-testid="family-tile"]')
    expect(Array.from(tiles).map((t) => t.getAttribute("href"))).toEqual([
      "/fragrance/fresh",
      "/fragrance/woody",
      "/fragrance/oud",
    ])
    expect(container.textContent).not.toContain("Floral")
  })
})
