import { readFileSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { contrastRatio, lightSwatches, onPhotoSwatch, swatches } from "./swatches"

const css = readFileSync(
  path.join(process.cwd(), "src/styles/tokens.css"),
  "utf8"
)

const block = (selector: string) => {
  const open = css.indexOf(selector + " {")
  const close = css.indexOf("}", open)
  return css.slice(open, close)
}

const tokensIn = (body: string) =>
  Array.from(body.matchAll(/--sc-([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)).map(
    (m) => ({ name: m[1], hex: m[2].toLowerCase() })
  )

const palettes = [
  { label: "dark", list: swatches, tokens: tokensIn(block(':root, html[data-mode="dark"]')) },
  { label: "light", list: lightSwatches, tokens: tokensIn(block('html[data-mode="light"]')) },
]

describe("design system swatches", () => {
  for (const { label, list, tokens } of palettes) {
    it(`${label}: has a swatch with the same hex for every --sc-* token`, () => {
      for (const token of tokens) {
        const swatch = list.find((s) => s.name === token.name)
        expect(swatch, `missing swatch for --sc-${token.name}`).toBeDefined()
        expect(swatch?.hex.toLowerCase()).toBe(token.hex)
      }
    })

    it(`${label}: has no swatch without a token`, () => {
      const names = tokens.map((t) => t.name)
      for (const swatch of list) {
        expect(names, `no token for swatch ${swatch.name}`).toContain(swatch.name)
      }
    })

    it(`${label}: covers all fourteen mode tokens`, () => {
      expect(tokens).toHaveLength(14)
      expect(list).toHaveLength(14)
    })
  }

  it("lists the mode-independent on-photo token declared outside the mode blocks", () => {
    const match = css.match(/--sc-on-photo:\s*(#[0-9a-fA-F]{6})\s*;/)
    expect(match?.[1].toLowerCase()).toBe(onPhotoSwatch.hex)
  })

  it("computes contrast ratios", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5)
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5)
  })
})
