import { describe, expect, it } from "vitest"
import { checkSeo } from "./seo-checks.mjs"

const URL_ = "http://localhost:8000/us/store"
const full = `<!DOCTYPE html><html lang="en"><head>
<title>Shop | Store</title>
<meta name="description" content="A good description.">
<link rel="canonical" href="https://example.com/us/store">
<meta name="robots" content="index, follow">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"x"}</script>
</head><body></body></html>`

describe("checkSeo", () => {
  it("a full head gives no issues and the right types", () => {
    const r = checkSeo(full, URL_)
    expect(r.issues).toEqual([])
    expect(r.title).toBe("Shop | Store")
    expect(r.description).toBe("A good description.")
    expect(r.canonical).toBe("https://example.com/us/store")
    expect(r.robots).toBe("index, follow")
    expect(r.lang).toBe("en")
    expect(r.jsonLd).toEqual({ count: 1, types: ["Product"], invalid: 0 })
  })

  it("counts a broken JSON-LD block as invalid and flags it", () => {
    const html = full.replace(
      "</head>",
      `<script type="application/ld+json">{ not json</script></head>`
    )
    const r = checkSeo(html, URL_)
    expect(r.jsonLd.count).toBe(2)
    expect(r.jsonLd.invalid).toBe(1)
    expect(r.issues.some((i) => /json-ld/i.test(i))).toBe(true)
  })

  it("collects @type from @graph members and array types", () => {
    const html = `<html lang="en"><head><title>t</title><script type="application/ld+json">
      {"@context":"https://schema.org","@graph":[{"@type":"Organization"},{"@type":["WebSite","Thing"]}]}
    </script></head></html>`
    expect(checkSeo(html, URL_).jsonLd.types).toEqual(["Organization", "WebSite", "Thing"])
  })

  it("flags a 170 character description, not a 160 one", () => {
    const mk = (n: number) => full.replace("A good description.", "d".repeat(n))
    expect(checkSeo(mk(170), URL_).issues.some((i) => /description/i.test(i) && /160/.test(i))).toBe(true)
    expect(checkSeo(mk(160), URL_).issues).toEqual([])
  })

  it("parses reversed attribute order and single quotes", () => {
    const html = `<html lang='fr'><head><title>T</title>
      <meta content='desc here' name='description'>
      <link href='/canon' rel='canonical'>
      <meta content='noindex, nofollow' name='robots'></head></html>`
    const r = checkSeo(html, URL_)
    expect(r.description).toBe("desc here")
    expect(r.canonical).toBe("/canon")
    expect(r.robots).toBe("noindex, nofollow")
    expect(r.lang).toBe("fr")
    expect(r.issues).toEqual([])
  })

  it("an empty string gives every issue without throwing", () => {
    const r = checkSeo("", URL_)
    expect(r.title).toBeNull()
    expect(r.lang).toBeNull()
    expect(r.jsonLd).toEqual({ count: 0, types: [], invalid: 0 })
    expect(r.issues.length).toBe(4)
  })

  it("returns noindex robots content verbatim", () => {
    const r = checkSeo(full.replace("index, follow", "noindex,nofollow"), URL_)
    expect(r.robots).toBe("noindex,nofollow")
  })
})
