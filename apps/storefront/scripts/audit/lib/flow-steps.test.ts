import { describe, expect, it } from "vitest"
import { runSteps, scrub } from "./flow-steps.mjs"

const SECRET = "Zx9-secret-Pw!42"

describe("runSteps", () => {
  it("runs in order, records ok, detail and integer durations", async () => {
    const order: string[] = []
    const res = await runSteps([
      { id: "a", run: async () => (order.push("a"), { ok: true, detail: "fine" }) },
      { id: "b", run: async () => (order.push("b"), { ok: true }) },
    ])
    expect(order).toEqual(["a", "b"])
    expect(res.map((r) => [r.id, r.ok, r.detail])).toEqual([["a", true, "fine"], ["b", true, ""]])
    for (const r of res) {
      expect(Number.isInteger(r.ms)).toBe(true)
      expect(r.ms).toBeGreaterThanOrEqual(0)
    }
  })
  it("stops after the first failure and marks the rest skipped", async () => {
    let ran = false
    const res = await runSteps([
      { id: "a", run: async () => ({ ok: false, detail: "nope" }) },
      { id: "b", run: async () => ((ran = true), { ok: true }) },
      { id: "c", run: async () => ({ ok: true }) },
    ])
    expect(ran).toBe(false)
    expect(res.map((r) => [r.id, r.ok, r.skipped ?? false])).toEqual([["a", false, false], ["b", false, true], ["c", false, true]])
    expect(res[1].detail).toBe("skipped")
    expect(res[1].ms).toBe(0)
  })
  it("converts a thrown error to a failure with the message", async () => {
    const res = await runSteps([
      { id: "a", run: async () => { throw new Error("boom\nsecond line") } },
      { id: "b", run: async () => ({ ok: true }) },
    ])
    expect(res[0].ok).toBe(false)
    expect(res[0].detail).toContain("boom")
    expect(res[1].skipped).toBe(true)
  })
  it("handles a non-Error throw and an empty list", async () => {
    const res = await runSteps([{ id: "a", run: async () => { throw "str" } }])
    expect(res[0].detail).toContain("str")
    expect(await runSteps([])).toEqual([])
  })
  it("applies the scrub option to details and errors, so no result holds the secret", async () => {
    const res = await runSteps(
      [
        { id: "a", run: async () => ({ ok: true, detail: `typed ${SECRET} here` }) },
        { id: "b", run: async () => { throw new Error(`failed with ${SECRET} and pk_test_abc123`) } },
        { id: "c", run: async () => ({ ok: true }) },
      ],
      { secrets: [SECRET] }
    )
    const json = JSON.stringify(res)
    expect(json).not.toContain(SECRET)
    expect(json).not.toContain("pk_test_abc123")
    expect(json).toContain("[redacted]")
  })
})

describe("scrub", () => {
  it("removes a secret in any position and every occurrence", () => {
    expect(scrub(`${SECRET} start`, [SECRET])).toBe("[redacted] start")
    expect(scrub(`mid ${SECRET} mid`, [SECRET])).toBe("mid [redacted] mid")
    expect(scrub(`end ${SECRET}`, [SECRET])).toBe("end [redacted]")
    expect(scrub(`${SECRET}${SECRET}`, [SECRET])).toBe("[redacted][redacted]")
  })
  it("treats regex metacharacters in a secret literally and ignores empty secrets", () => {
    expect(scrub("a.b*c a-b-c", ["a.b*c"])).toBe("[redacted] a-b-c")
    expect(scrub("plain", ["", "  "])).toBe("plain")
  })
  it("removes pk_/sk_ tokens and Authorization header values", () => {
    expect(scrub("key pk_test_123 and sk_live_AbC9", [])).toBe("key [redacted] and [redacted]")
    const out = scrub("Authorization: Bearer abc.def.ghi next", [])
    expect(out).not.toContain("abc.def.ghi")
    expect(out).toContain("[redacted]")
  })
  it("leaves ordinary text alone", () => {
    const t = "Cart shows 1 line, subtotal doubled to 2 x item; desk_pk and task_skill stay"
    expect(scrub(t, [SECRET])).toBe(t)
  })
})
