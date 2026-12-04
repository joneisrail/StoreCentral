// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../../test/render"
import { toFragranceProfile } from "@lib/util/fragrance-profile"
import { familyHref } from "@lib/fragrance-families"
import FragranceProfileSection from "./index"

afterEach(cleanup)

describe("FragranceProfileSection", () => {
  it("renders nothing when the profile is empty", () => {
    const { container } = render(
      <FragranceProfileSection profile={toFragranceProfile({})} />
    )
    expect(container.innerHTML).toBe("")
  })

  it("shows only the present rows and note groups", () => {
    const { container } = render(
      <FragranceProfileSection
        profile={toFragranceProfile({
          metadata: { fragrance_family: "Woody", top_notes: "Bergamot, Pear" },
        })}
      />
    )
    const text = container.textContent ?? ""
    expect(text).toContain("Family")
    expect(text).toContain("Woody")
    expect(text).not.toContain("Gender")
    expect(text).not.toContain("Concentration")
    expect(text).toContain("Top notes")
    expect(text).toContain("Bergamot")
    expect(text).toContain("Pear")
    expect(text).not.toContain("Middle notes")
    expect(text).not.toContain("Base notes")
  })

  it("shows all groups when present", () => {
    const { container } = render(
      <FragranceProfileSection
        profile={toFragranceProfile({
          metadata: {
            gender: "Unisex",
            concentration: "EDP",
            middle_notes: ["Rose"],
            base_notes: ["Oud"],
          },
        })}
      />
    )
    const text = container.textContent ?? ""
    expect(text).toContain("Gender")
    expect(text).toContain("Concentration")
    expect(text).toContain("Middle notes")
    expect(text).toContain("Base notes")
  })

  it("links each vocabulary family to its page and leaves other values as text", () => {
    const { container } = render(
      <FragranceProfileSection
        profile={toFragranceProfile({
          metadata: { fragrance_family: "Woody, Oud" },
        })}
      />
    )
    const links = Array.from(container.querySelectorAll("dd a"))
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/fragrance/woody",
      "/fragrance/oud",
    ])
    expect(links.map((a) => a.textContent)).toEqual(["Woody", "Oud"])
  })

  it("shows the canonical label for a differently cased family", () => {
    const { container } = render(
      <FragranceProfileSection
        profile={toFragranceProfile({ metadata: { fragrance_family: "woody" } })}
      />
    )
    const link = container.querySelector("dd a")
    expect(link?.textContent).toBe("Woody")
    expect(link?.getAttribute("href")).toBe("/fragrance/woody")
  })

  it("renders an unknown family as plain text", () => {
    const { container } = render(
      <FragranceProfileSection
        profile={toFragranceProfile({ metadata: { fragrance_family: "Leathery" } })}
      />
    )
    expect(container.querySelector("a")).toBeNull()
    expect(container.textContent).toContain("Leathery")
  })

  it("mixes links and text and has no row without a family", () => {
    const mixed = render(
      <FragranceProfileSection
        profile={toFragranceProfile({
          metadata: { fragrance_family: "Woody, Leathery" },
        })}
      />
    )
    expect(mixed.container.querySelectorAll("dd a")).toHaveLength(1)
    expect(mixed.container.textContent).toContain("Leathery")

    const none = render(
      <FragranceProfileSection
        profile={toFragranceProfile({ metadata: { gender: "Unisex" } })}
      />
    )
    expect(none.container.textContent).not.toContain("Family")
  })

  it("renders one note group when only top notes exist", () => {
    const { container } = render(
      <FragranceProfileSection
        profile={toFragranceProfile({ metadata: { top_notes: "Bergamot, Pear" } })}
      />
    )
    expect(container.querySelectorAll("[data-testid=\"fragrance-notes\"] h3")).toHaveLength(1)
    expect(container.querySelectorAll("[data-testid=\"fragrance-notes\"] li")).toHaveLength(2)
  })

  it("uses familyHref for the family link", () => {
    const { container } = render(
      <FragranceProfileSection
        profile={toFragranceProfile({ metadata: { fragrance_family: "Oud" } })}
      />
    )
    expect(container.querySelector("dd a")?.getAttribute("href")).toBe(
      familyHref("oud")
    )
  })
})
