import { describe, expect, it } from "vitest"
import { summariseAxe } from "./axe-result.mjs"

const v = (id: string, impact: string | null, n: number) => ({ id, impact, help: `help ${id}`, nodes: new Array(n).fill({}) })

describe("summariseAxe", () => {
  it("is unchecked for a non-2xx status regardless of violations", () => {
    const r = summariseAxe({ violations: [], passes: new Array(30).fill({}) }, 500)
    expect(r.checked).toBe(false)
    expect(r.violations).toEqual([])
    expect(summariseAxe({ violations: [v("a", "serious", 1)], passes: [{}] }, 404).checked).toBe(false)
  })
  it("is unchecked when there are zero passes and zero violations", () => {
    expect(summariseAxe({ violations: [], passes: [] }, 200).checked).toBe(false)
  })
  it("is unchecked for a missing result or status 0", () => {
    expect(summariseAxe(null as never, 200).checked).toBe(false)
    expect(summariseAxe({ violations: [], passes: [{}] }, 0).checked).toBe(false)
  })
  it("groups violations by impact with node counts", () => {
    const r = summariseAxe(
      { violations: [v("color-contrast", "serious", 4), v("label", "critical", 1), v("x", "serious", 2), v("y", null, 1)], passes: [{}] },
      200
    )
    expect(r.checked).toBe(true)
    expect(r.violations).toEqual([
      { id: "color-contrast", impact: "serious", nodes: 4, help: "help color-contrast" },
      { id: "label", impact: "critical", nodes: 1, help: "help label" },
      { id: "x", impact: "serious", nodes: 2, help: "help x" },
      { id: "y", impact: "unknown", nodes: 1, help: "help y" },
    ])
    expect(r.byImpact).toEqual({ serious: 6, critical: 1, unknown: 1 })
  })
  it("is checked and clean with passes and no violations", () => {
    expect(summariseAxe({ violations: [], passes: [{}] }, 200)).toEqual({ checked: true, violations: [], byImpact: {} })
  })
})
