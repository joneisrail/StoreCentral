import { describe, expect, it } from "vitest"
import { TARGETS, evaluateScores } from "./targets.mjs"

describe("TARGETS", () => {
  it("holds the Lighthouse targets", () => {
    expect(TARGETS).toEqual({ performance: 90, accessibility: 90, "best-practices": 90, seo: 95 })
  })
})

describe("evaluateScores", () => {
  it("compares against targets, equality is met", () => {
    const out = evaluateScores({ performance: 90, accessibility: 89, "best-practices": 100, seo: 94 })
    const by = Object.fromEntries(out.map((r) => [r.category, r]))
    expect(by.performance).toEqual({ category: "performance", score: 90, target: 90, met: true })
    expect(by.accessibility.met).toBe(false)
    expect(by["best-practices"].met).toBe(true)
    expect(by.seo.met).toBe(false)
  })
  it("gives met null for a missing or null category", () => {
    const out = evaluateScores({ performance: 95, seo: null })
    const by = Object.fromEntries(out.map((r) => [r.category, r]))
    expect(by.accessibility).toEqual({ category: "accessibility", score: null, target: 90, met: null })
    expect(by.seo.met).toBeNull()
    expect(out).toHaveLength(4)
  })
})
