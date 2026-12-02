import { describe, expect, it, vi } from "vitest"
import { auditPage, probeFile } from "./seo.mjs"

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
})
