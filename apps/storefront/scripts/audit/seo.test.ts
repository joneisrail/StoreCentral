import { describe, expect, it, vi } from "vitest"
import { auditPage, classifyProbe, probeFile, run } from "./seo.mjs"

const res = (status: number, body = "") => ({ ok: status >= 200 && status < 300, status, text: async () => body })

describe("seo kind", () => {
  it("a 404 page is failed with its status, not a pass", async () => {
    const r: any = await auditPage("x", "/x", "http://h/x", vi.fn(async () => res(404, "<html></html>")) as any)
    expect(r.failed).toBe("HTTP 404")
    expect(r.status).toBe(404)
    expect(r.issues).toBeUndefined()
  })
  it("a network error is failed with null status", async () => {
    const r: any = await auditPage("x", "/x", "http://h/x", vi.fn(async () => { throw new Error("ECONNREFUSED\nstack") }) as any)
    expect(r).toMatchObject({ failed: "ECONNREFUSED", status: null })
  })
  it("a 200 page runs checkSeo", async () => {
    const r: any = await auditPage("x", "/x", "http://h/x", vi.fn(async () => res(200, "")) as any)
    expect(r.failed).toBeNull()
    expect(r.issues.length).toBe(4)
  })
  it("a 404 sitemap is labelled Phase 11", async () => {
    const r = await probeFile("http://h", "/sitemap.xml", vi.fn(async () => res(404)) as any)
    expect(r).toMatchObject({ status: 404, present: false })
    expect(r.note).toMatch(/Phase 11/)
  })
  it("probeFile records contentType and final url and uses the content check", async () => {
    const f: any = vi.fn(async () => ({
      ...res(200, "<html>Not found</html>"),
      url: "http://h/404",
      headers: { get: () => "text/html; charset=utf-8" },
    }))
    const r: any = await probeFile("http://h", "/sitemap.xml", f)
    expect(r).toMatchObject({ status: 200, present: false, contentType: "text/html; charset=utf-8", finalUrl: "http://h/404" })
    expect(r.reason).toBeTruthy()
  })
})

describe("classifyProbe", () => {
  const xml = '<?xml version="1.0"?><urlset xmlns="x"><url><loc>a</loc></url></urlset>'
  it("real sitemap xml is present", () =>
    expect(classifyProbe({ kind: "sitemap", status: 200, contentType: "application/xml", body: xml }).present).toBe(true))
  it("sitemapindex is present", () =>
    expect(classifyProbe({ kind: "sitemap", status: 200, contentType: "text/xml", body: "<sitemapindex></sitemapindex>" }).present).toBe(true))
  it("html not-found page with status 200 is not present", () => {
    const r = classifyProbe({ kind: "sitemap", status: 200, contentType: "text/html", body: "<html>Page not found</html>" })
    expect(r.present).toBe(false)
    expect(r.reason).toMatch(/urlset|sitemapindex/)
  })
  it("404 is not present", () =>
    expect(classifyProbe({ kind: "sitemap", status: 404, contentType: "text/html", body: "" }).present).toBe(false))
  it("robots with User-agent is present", () =>
    expect(classifyProbe({ kind: "robots", status: 200, contentType: "text/plain", body: "User-agent: *\nAllow: /" }).present).toBe(true))
  it("robots served as text/html is not present", () =>
    expect(classifyProbe({ kind: "robots", status: 200, contentType: "text/html", body: "User-agent: *" }).present).toBe(false))
  it("robots without a User-agent line is not present", () =>
    expect(classifyProbe({ kind: "robots", status: 200, contentType: "text/plain", body: "hello" }).present).toBe(false))
})

describe("run vacuous pass", () => {
  const origin = { config: { baseUrl: "http://h/us" } }
  it("throws when every page fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => res(500)))
    await expect(run({ ...origin, pages: [{ id: "a", path: "/a", kind: "page" }] } as any)).rejects.toThrow(/no page/i)
    vi.unstubAllGlobals()
  })
  it("throws when the page list is empty", async () => {
    await expect(run({ ...origin, pages: [] } as any)).rejects.toThrow(/no page/i)
  })
})
