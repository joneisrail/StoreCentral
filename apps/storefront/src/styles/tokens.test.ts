import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const css = readFileSync(join(__dirname, "tokens.css"), "utf8")

const NAMES = [
  "ivory",
  "paper",
  "charcoal",
  "warm-grey",
  "line",
  "line-strong",
  "gold",
  "gold-deep",
  "botanical",
  "botanical-deep",
  "champagne",
] as const

const MODE_NAMES = [...NAMES, "error", "success", "on-gold"] as const

const DARK_SELECTOR = ':root, html[data-mode="dark"]'
const LIGHT_SELECTOR = 'html[data-mode="light"]'

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`)
  if (start === -1) return ""
  const open = css.indexOf("{", start)
  const close = css.indexOf("}", open)
  return css.slice(open + 1, close)
}

function values(body: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of Array.from(
    body.matchAll(/--sc-([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)
  )) {
    out[m[1]] = m[2].toLowerCase()
  }
  return out
}

function channel(v: number): number {
  const s = v / 255
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

// Text over a photo: the hero overlay is rgb(30 29 27 / 0.65) in both modes.
const OVERLAY = { rgb: [30, 29, 27], alpha: 0.65 }

function composite(photo: string): string {
  const n = parseInt(photo.slice(1), 16)
  const src = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const out = src.map((c, i) =>
    Math.round(OVERLAY.rgb[i] * OVERLAY.alpha + c * (1 - OVERLAY.alpha))
  )
  return "#" + out.map((c) => c.toString(16).padStart(2, "0")).join("")
}

const modes = [
  { mode: "dark", selector: DARK_SELECTOR, scheme: "dark" },
  { mode: "light", selector: LIGHT_SELECTOR, scheme: "light" },
]

describe("tokens.css palettes", () => {
  it("applies the dark palette to :root so no attribute means dark", () => {
    expect(css).toContain(`${DARK_SELECTOR} {`)
  })

  for (const { mode, selector, scheme } of modes) {
    describe(`${mode} mode`, () => {
      const body = block(selector)
      const v = values(body)

      it("defines all eleven mode --sc-* names as #rrggbb", () => {
        expect(Object.keys(v).sort()).toEqual([...MODE_NAMES].sort())
        for (const n of MODE_NAMES) expect(v[n], `--sc-${n}`).toMatch(/^#[0-9a-f]{6}$/)
      })

      it("sets color-scheme", () => {
        expect(body).toMatch(new RegExp("color-scheme: *" + scheme + " *;"))
      })

      const text: Array<[string, string]> = [
        ["charcoal", "ivory"],
        ["charcoal", "paper"],
        ["warm-grey", "ivory"],
        ["warm-grey", "paper"],
        ["gold-deep", "ivory"],
        ["gold-deep", "paper"],
        ["error", "ivory"],
        ["error", "paper"],
        ["success", "ivory"],
        ["success", "paper"],
        ["on-gold", "gold"],
        // hover:text-paper on hover:bg-gold-deep (Button primary and gold)
        ["paper", "gold-deep"],
        ["botanical-deep", "ivory"],
        ["botanical-deep", "paper"],
      ]
      for (const [fg, bg] of text) {
        it(`${fg} on ${bg} >= 4.5`, () => {
          expect(contrast(v[fg], v[bg])).toBeGreaterThanOrEqual(4.5)
        })
      }

      const ui: Array<[string, string]> = [
        ["line-strong", "ivory"],
        ["line-strong", "paper"],
        ["gold", "ivory"],
        ["botanical", "ivory"],
      ]
      for (const [fg, bg] of ui) {
        it(`${fg} on ${bg} >= 3`, () => {
          expect(contrast(v[fg], v[bg])).toBeGreaterThanOrEqual(3)
        })
      }
    })
  }
})

describe("champagne (decorative, no contrast requirement)", () => {
  it("is defined in both modes as #rrggbb", () => {
    const dark = values(block(DARK_SELECTOR))
    const light = values(block(LIGHT_SELECTOR))
    expect(dark.champagne).toMatch(/^#[0-9a-f]{6}$/)
    expect(light.champagne).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe("preset variable mapping", () => {
  it("is declared on html:root so it beats the Medusa UI preset's own :root and .dark values regardless of stylesheet order", () => {
    expect(css).toContain("html:root {")
    expect(css).toMatch(/html:root \{[^}]*--fg-base:\s*var\(--sc-charcoal\)/)
    expect(css).not.toMatch(/\n:root \{[^}]*--fg-base/)
  })

  it("maps every --bg-*, --fg-*, --border-* and --button-* variable to a var(--sc-*) token", () => {
    const body = block("html:root")
    const decls = Array.from(
      body.matchAll(/--((?:bg|fg|border|button)-[a-z-]+):\s*([^;]+);/g)
    )
    expect(decls.length).toBeGreaterThanOrEqual(18)
    for (const [, name, value] of decls) {
      expect(value.trim(), `--${name}`).toMatch(/^var\(--sc-[a-z-]+\)$/)
    }
  })
})

describe("mode-independent on-photo token", () => {
  const rootBlock = css.slice(css.indexOf("\n:root {") + 1)
  const onPhoto = rootBlock.match(/--sc-on-photo:\s*(#[0-9a-fA-F]{6})\s*;/)?.[1]

  it("is declared outside both mode blocks", () => {
    expect(onPhoto).toBeDefined()
    expect(block(DARK_SELECTOR)).not.toContain("--sc-on-photo")
    expect(block(LIGHT_SELECTOR)).not.toContain("--sc-on-photo")
  })

  // White photo + overlay composites to #6d6c6b (4.58:1 with #f4efe6, so even
  // small text passes); mid grey #808080 composites to #40403e (9.07:1).
  it("is >= 3 for large text over the overlay on a white photo", () => {
    expect(contrast(onPhoto as string, composite("#ffffff"))).toBeGreaterThanOrEqual(3)
  })

  it("is >= 4.5 over the overlay on a mid grey photo", () => {
    expect(contrast(onPhoto as string, composite("#808080"))).toBeGreaterThanOrEqual(4.5)
  })
})
