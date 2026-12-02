import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"
import { aggregateRuns, extractLighthouse } from "./lighthouse-result.mjs"

const fx = (n: string) => JSON.parse(fs.readFileSync(path.join(__dirname, "__fixtures__", n), "utf8"))

describe("extractLighthouse", () => {
  it("reads integer category scores, metrics, transfer size and request count", () => {
    const r = extractLighthouse(fx("lh-sample.json"))
    expect(r.failed).toBeNull()
    expect(r.status).toBe(200)
    expect(r.scores).toEqual({ performance: 66, accessibility: 100, "best-practices": 100, seo: 92 })
    expect(Object.values(r.scores).every((s) => Number.isInteger(s))).toBe(true)
    expect(r.metrics.lcp).toBeCloseTo(3647.07, 1)
    expect(r.metrics.cls).toBe(0)
    expect(r.metrics.tbt).toBeCloseTo(773.24, 1)
    expect(r.metrics.fcp).toBeCloseTo(1561.55, 1)
    expect(r.metrics.si).toBeCloseTo(5305.97, 1)
    expect(r.metrics.transferBytes).toBe(458451)
    expect(r.metrics.requests).toBe(50)
  })

  it("marks a runtimeError as failed with null scores", () => {
    const r = extractLighthouse(fx("lh-runtime-error.json"))
    expect(r.failed).toContain("NO_FCP")
    expect(Object.values(r.scores).every((s) => s === null)).toBe(true)
    expect(r.metrics.lcp).toBeNull()
  })

  it("marks a non-2xx main document as failed with its status, never a score", () => {
    const r = extractLighthouse(fx("lh-404.json"))
    expect(r.status).toBe(404)
    expect(r.failed).toContain("404")
    expect(Object.values(r.scores).every((s) => s === null)).toBe(true)
  })

  it("fails when the main document status cannot be found", () => {
    const lhr = fx("lh-sample.json")
    lhr.audits["network-requests"].details.items = []
    const r = extractLighthouse(lhr)
    expect(r.status).toBeNull()
    expect(r.failed).not.toBeNull()
  })

  it("gives null for a missing category", () => {
    const lhr = fx("lh-sample.json")
    delete lhr.categories.seo
    expect(extractLighthouse(lhr).scores.seo).toBeNull()
  })
})

describe("aggregateRuns", () => {
  const run = (perf: number, lcp: number) => {
    const r = extractLighthouse(fx("lh-sample.json"))
    return { ...r, scores: { ...r.scores, performance: perf }, metrics: { ...r.metrics, lcp } }
  }

  it("takes the median per field", () => {
    const a = aggregateRuns([run(60, 4000), run(70, 3000), run(80, 5000)])
    expect(a.scores.performance).toBe(70)
    expect(a.metrics.lcp).toBe(4000)
    expect(a.failedRuns).toBe(0)
  })

  it("ignores a failed run and reports it", () => {
    const a = aggregateRuns([run(60, 4000), extractLighthouse(fx("lh-404.json")), run(80, 5000)])
    expect(a.failedRuns).toBe(1)
    expect(a.scores.performance).toBe(70)
    expect(a.metrics.lcp).toBe(4500)
  })

  it("returns null scores when every run failed", () => {
    const a = aggregateRuns([extractLighthouse(fx("lh-404.json")), extractLighthouse(fx("lh-runtime-error.json"))])
    expect(a.failedRuns).toBe(2)
    expect(Object.values(a.scores).every((s) => s === null)).toBe(true)
    expect(a.metrics.lcp).toBeNull()
  })

  it("handles empty input as all-null", () => {
    const a = aggregateRuns([])
    expect(a.failedRuns).toBe(0)
    expect(a.scores.performance).toBeNull()
  })
})
