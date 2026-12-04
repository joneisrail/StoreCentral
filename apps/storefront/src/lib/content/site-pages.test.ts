import { describe, expect, it } from "vitest"

import { getSitePageHref, sitePages, type SitePageKey } from "./site-pages"

const pagesWith = (contact: string | null) => ({
  contact,
  privacy: null,
  terms: null,
  customerService: null,
})

describe("getSitePageHref", () => {
  it("ships every page empty", () => {
    const keys: SitePageKey[] = ["contact", "privacy", "terms", "customerService"]
    for (const key of keys) {
      expect(sitePages[key]).toBeNull()
      expect(getSitePageHref(key)).toBeNull()
    }
  })

  it("returns null for blank, external, protocol-relative and relative values", () => {
    expect(getSitePageHref("contact", pagesWith("   "))).toBeNull()
    expect(getSitePageHref("contact", pagesWith(""))).toBeNull()
    expect(getSitePageHref("contact", pagesWith("https://x.com"))).toBeNull()
    expect(getSitePageHref("contact", pagesWith("//x.com"))).toBeNull()
    expect(getSitePageHref("contact", pagesWith("contact"))).toBeNull()
  })

  it("returns the trimmed internal path", () => {
    expect(getSitePageHref("contact", pagesWith(" /pages/contact "))).toBe(
      "/pages/contact"
    )
  })
})
