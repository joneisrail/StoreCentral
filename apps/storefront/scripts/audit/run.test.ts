import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { KINDS, exitCodeFor, runKinds, scrub, writeResult } from "./run.mjs"

const KEY = "pk_secretkey_1234567890"
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "audit-run-"))
const ctx = { config: { publishableKey: KEY } } as any
const quiet = { log: () => {}, error: () => {} }

describe("KINDS", () => {
  it("includes seo", () => expect(KINDS.seo).toBe("./seo.mjs"))
})

describe("scrub and writeResult", () => {
  it("scrub replaces every occurrence of a secret", () => {
    expect(scrub(`a ${KEY} b ${KEY}`, [KEY])).toBe("a [redacted] b [redacted]")
    expect(scrub("plain", [null, ""])).toBe("plain")
  })
  it("no written file contains the key", () => {
    const dir = tmp()
    writeResult(dir, "x", { leak: KEY, nested: { h: `k=${KEY}` } }, [KEY])
    for (const f of fs.readdirSync(dir)) expect(fs.readFileSync(path.join(dir, f), "utf8")).not.toContain(KEY)
    expect(fs.existsSync(path.join(dir, "latest-x.json"))).toBe(true)
  })
})

describe("runKinds", () => {
  it("records a throwing kind as failed (scrubbed) and still runs the rest", async () => {
    const dir = tmp()
    const load = async (k: string) =>
      k === "bad"
        ? { run: async () => { throw new Error(`boom ${KEY}`) } }
        : { run: async () => ({ ok: k }) }
    const out = await runKinds(["bad", "good"], ctx, { outDir: dir, secrets: [KEY], load, ...quiet })
    expect(out[0]).toMatchObject({ kind: "bad", status: "failed" })
    expect(out[0].message).not.toContain(KEY)
    expect(out[0].message).toContain("boom")
    expect(out[1]).toMatchObject({ kind: "good", status: "ok" })
    expect(fs.existsSync(path.join(dir, "latest-good.json"))).toBe(true)
  })
  it("a missing module is not implemented", async () => {
    const out = await runKinds(["gone"], ctx, { outDir: tmp(), secrets: [], load: async () => null, ...quiet })
    expect(out[0].status).toBe("not-implemented")
  })
})

describe("exitCodeFor", () => {
  const o = (status: string) => ({ kind: "k", status }) as any
  it("failed kinds exit non-zero", () => expect(exitCodeFor([o("ok"), o("failed")], false)).toBe(1))
  it("explicit missing kind exits non-zero", () => expect(exitCodeFor([o("not-implemented")], true)).toBe(1))
  it("missing kind inside all does not", () => expect(exitCodeFor([o("ok"), o("not-implemented")], false)).toBe(0))
})
