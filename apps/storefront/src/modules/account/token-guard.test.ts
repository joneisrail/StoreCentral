import { readdirSync, readFileSync, statSync } from "fs"
import { join, relative } from "path"
import { describe, expect, it } from "vitest"

const root = join(__dirname, "..")
const dirs = ["account", "order"].map((d) => join(root, d))

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return walk(p)
    return /\.(tsx?|css)$/.test(name) && !/\.test\./.test(name) ? [p] : []
  })
}

const files = dirs.flatMap(walk).map((p) => ({
  rel: relative(root, p).split("\\").join("/"),
  src: readFileSync(p, "utf8"),
}))

// Hex literals allowed only where a third-party widget needs raw values.
const HEX_ALLOW: Record<string, string> = {}

// The cart guard's patterns, plus the grey/neutral/white utilities the starter
// account and order modules used.
const FORBIDDEN = [
  /ui-bg-/,
  /ui-fg-/,
  /ui-border-/,
  /text-ui-/,
  /bg-ui-/,
  /border-ui-/,
  /warm-gray/,
  /\b(?:text|bg|border|divide|ring|fill|stroke)-(?:gray|grey|neutral|slate|zinc)-\d/,
  /\b(?:bg|text|border)-(?:white|black)\b/,
]

describe("account/order design token guard", () => {
  it("scans a non-trivial set of files", () => {
    expect(files.length).toBeGreaterThan(20)
  })

  it.each(FORBIDDEN.map((r) => [r.source, r] as const))(
    "has no %s",
    (_n, re) => {
      const offenders = files.filter((f) => re.test(f.src)).map((f) => f.rel)
      expect(offenders).toEqual([])
    }
  )

  it("has no raw hex colours outside the allow-list", () => {
    const offenders = files
      .filter((f) => !(f.rel in HEX_ALLOW) && /#[0-9a-fA-F]{3,8}\b/.test(f.src))
      .map((f) => f.rel)
    expect(offenders).toEqual([])
  })

  it("has no alpha suffix on a token colour", () => {
    const re =
      /\b(?:bg|text|border|ring|fill|stroke)-(?:ivory|paper|charcoal|warm-grey|line|line-strong|gold|gold-deep)\/\d+/
    expect(files.filter((f) => re.test(f.src)).map((f) => f.rel)).toEqual([])
  })

  it("has no fixed wide widths or unstacked fractional columns", () => {
    // 360px phones: a w-[400px] or a bare w-1/3 column overflows or crushes.
    const re =
      /(?<![:\w-])w-\[(?:[3-9]\d\d|\d{4,})px\]|(?<![:\w-])w-(?:1\/3|2\/3|1\/4|3\/4)\b/
    expect(files.filter((f) => re.test(f.src)).map((f) => f.rel)).toEqual([])
  })

  it("files with native controls mention a 44px utility", () => {
    const ok = /min-h-\[44px\]|\bh-11\b|size="large"/
    // A hidden input is not a control.
    const native = /<(?:button|select)|<input(?![^>]*type="hidden")/
    const offenders = files
      .filter((f) => native.test(f.src) && !ok.test(f.src))
      .map((f) => f.rel)
    expect(offenders).toEqual([])
  })
})
