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

// The shared Button, IconButton and Input are at least 44px tall at every
// width, so only raw native elements need the utility on their own tag.
const TAG = /<(?:button|select|input)\b(?:=>|[^>])*>/g
const TALL = /(?<![:\w-])(?:min-h-\[(?:4[4-9]|[5-9]\d|\d{3,})px\]|h-11\b|size="large")/

function rawControlsBelow44(src: string): string[] {
  return (src.match(TAG) ?? []).filter(
    (tag) => !/type="hidden"/.test(tag) && !TALL.test(tag)
  )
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

  it("every raw native control carries a 44px utility", () => {
    const offenders = files
      .filter((f) => rawControlsBelow44(f.src).length > 0)
      .map((f) => f.rel)
    expect(offenders).toEqual([])
  })

  describe("rawControlsBelow44", () => {
    it("accepts a file that only uses the shared Button", () => {
      const src = `import { Button } from "@modules/common/components/ui"
        export const A = () => <Button variant="secondary">Cancel</Button>`
      expect(rawControlsBelow44(src)).toEqual([])
    })

    it("flags a raw button without a 44px utility, even next to a shared Button", () => {
      const src = `import { Button } from "@modules/common/components/ui"
        export const A = () => (
          <div>
            <Button>Save</Button>
            <button onClick={() => go()} className="px-2">Edit</button>
          </div>
        )`
      expect(rawControlsBelow44(src)).toHaveLength(1)
    })

    it("accepts raw controls with a 44px utility or a taller min height", () => {
      expect(
        rawControlsBelow44('<button className="min-h-[44px]">a</button>')
      ).toEqual([])
      expect(rawControlsBelow44('<select className="h-11" />')).toEqual([])
      expect(
        rawControlsBelow44('<button className="min-h-[220px]">a</button>')
      ).toEqual([])
    })

    it("does not count a prefixed utility", () => {
      for (const cls of ["small:h-11", "lg:min-h-[44px]", "hover:h-11"]) {
        expect(
          rawControlsBelow44(`<button className="${cls}">a</button>`)
        ).toHaveLength(1)
      }
    })

    it("flags raw selects and inputs but not hidden inputs", () => {
      expect(rawControlsBelow44('<select className="p-2" />')).toHaveLength(1)
      expect(rawControlsBelow44('<input className="p-2" />')).toHaveLength(1)
      expect(rawControlsBelow44('<input type="hidden" name="a" />')).toEqual([])
    })
  })
})
