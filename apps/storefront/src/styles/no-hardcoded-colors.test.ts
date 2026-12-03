import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { describe, expect, it } from "vitest"

// Files (posix paths relative to src) allowed to hold literal colours, with the reason.
const ALLOWLIST: Record<string, string> = {
  "app/[countryCode]/(main)/design-system/swatches.ts":
    "documents the literal palette values shown on the design-system preview page",
  "modules/order/components/transfer-image/index.tsx":
    "decorative fixed-colour SVG illustration, not themed UI",
  "modules/common/components/drawer/index.tsx":
    "mode-independent charcoal scrim rgb(30 29 27/0.4); Tailwind cannot apply alpha to var colours",
  "modules/common/components/modal/index.tsx":
    "mode-independent charcoal scrim rgb(30 29 27/0.4); Tailwind cannot apply alpha to var colours",
  "modules/layout/components/search/drawer.tsx":
    "mode-independent charcoal scrim rgb(30 29 27/0.4); Tailwind cannot apply alpha to var colours",
  "modules/home/components/hero/hero-frame.tsx":
    "flat 0.65 charcoal overlay on photography, contrast documented in the file",
}

const SRC = join(__dirname, "..")
const SKIP_FILES = new Set(["styles/tokens.css", "styles/tokens.test.ts"])

const PREFIX =
  "bg|text|border|ring|from|to|via|divide|placeholder|fill|stroke|outline|shadow|decoration|caret|accent"
const PATTERNS: { name: string; re: RegExp }[] = [
  { name: "white/black utility", re: new RegExp(`\\b(${PREFIX})-(white|black)\\b`, "g") },
  {
    name: "palette utility",
    re: new RegExp(`\\b(${PREFIX})-(grey|gray|neutral|zinc|slate|stone)-\\d+\\b`, "g"),
  },
  { name: "hex colour", re: /#[0-9a-fA-F]{3,8}\b/g },
  { name: "rgb/hsl literal", re: /\b(rgba?|hsla?)\(/g },
  { name: "white/black attribute", re: /\b(fill|stroke|color)=["'](white|black)["']/g },
]

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.(ts|tsx|css)$/.test(entry) && !/\.test\./.test(entry)) out.push(full)
  }
  return out
}

function findHits(): string[] {
  const hits: string[] = []
  for (const file of walk(SRC)) {
    const rel = relative(SRC, file).split(sep).join("/")
    if (SKIP_FILES.has(rel) || rel in ALLOWLIST) continue
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .forEach((line, i) => {
        for (const { name, re } of PATTERNS) {
          for (const m of Array.from(line.matchAll(re))) {
            hits.push(`${rel}:${i + 1}  ${name}: ${m[0]}`)
          }
        }
      })
  }
  return hits
}

describe("no hard-coded colours", () => {
  it("uses theme tokens instead of white, black, grey-N or hex colours", () => {
    const hits = findHits()
    expect(hits, `Hard-coded colours found:\n${hits.join("\n")}`).toEqual([])
  })

  it("keeps every allowlist reason non-empty", () => {
    for (const [file, reason] of Object.entries(ALLOWLIST)) {
      expect(reason.length, file).toBeGreaterThanOrEqual(20)
    }
  })
})
