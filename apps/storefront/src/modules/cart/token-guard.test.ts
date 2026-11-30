import { readdirSync, readFileSync, statSync } from "fs"
import { join, relative } from "path"
import { describe, expect, it } from "vitest"

const root = join(__dirname, "..")
const dirs = [
  "cart",
  "layout/components/cart-dropdown",
  "layout/components/cart-button",
  "checkout",
].map((d) => join(root, d))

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

const FORBIDDEN = [
  /ui-bg-/,
  /ui-fg-/,
  /ui-border-/,
  /text-ui-/,
  /bg-ui-/,
  /border-ui-/,
  /warm-gray/,
]

describe("cart/checkout design token guard", () => {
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

  it("files with native controls mention a 44px utility", () => {
    const ok = /min-h-\[44px\]|\bh-11\b|size="large"/
    const offenders = files
      .filter((f) => /<(button|input|select)\b/.test(f.src) && !ok.test(f.src))
      .map((f) => f.rel)
    expect(offenders).toEqual([])
  })
})
