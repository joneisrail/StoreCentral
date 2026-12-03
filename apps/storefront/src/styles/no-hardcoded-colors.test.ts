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
    "mode-independent charcoal scrim rgb(0 0 0/0.6); Tailwind cannot apply alpha to var colours",
  "modules/common/components/modal/index.tsx":
    "mode-independent charcoal scrim rgb(0 0 0/0.6); Tailwind cannot apply alpha to var colours",
  "modules/layout/components/search/drawer.tsx":
    "mode-independent charcoal scrim rgb(0 0 0/0.6); Tailwind cannot apply alpha to var colours",
  "modules/home/components/hero/hero-frame.tsx":
    "flat 0.65 charcoal overlay on photography, contrast documented in the file",
}

const SRC = join(__dirname, "..")
const SKIP_FILES = new Set(["styles/tokens.css", "styles/tokens.test.ts"])

const PREFIX =
  "bg|text|border|ring|from|to|via|divide|placeholder|fill|stroke|outline|shadow|decoration|caret|accent"
const FAMILIES =
  "slate|gray|grey|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose"
const NAMED = "white|black|red|blue|green|yellow|orange|purple|pink|gray|grey|silver|gold|navy|teal"
const PATTERNS: { name: string; re: RegExp }[] = [
  { name: "white/black utility", re: new RegExp(`\\b(${PREFIX})-(white|black)\\b`, "g") },
  {
    name: "palette utility",
    re: new RegExp(`\\b(${PREFIX})-(${FAMILIES})-\\d+\\b`, "g"),
  },
  {
    name: "hex colour",
    re: /(?<![\w&/])#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b(?![\w-])/g,
  },
  { name: "colour function literal", re: /\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(/g },
  { name: "white/black attribute", re: /\b(fill|stroke|color)=["'](white|black)["']/g },
  {
    name: "named colour in style or css",
    re: new RegExp(
      `\\b(?:color|background(?:-color)?|border-color|fill|stroke)\\s*:\\s*["']?(?:${NAMED})\\b|\\b(?:color|backgroundColor|borderColor|fill|stroke)\\s*:\\s*["'](?:${NAMED})["']`,
      "g"
    ),
  },
  {
    name: "named colour in arbitrary utility",
    re: new RegExp(`\\b(?:${PREFIX})-\\[(?:${NAMED})\\]`, "g"),
  },
]

// Comment-only lines and lines carrying an href are not styling.
const isIgnoredLine = (line: string): boolean =>
  /^\s*(\/\/|\/\*|\*)/.test(line) || line.includes("href=")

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
        if (isIgnoredLine(line)) return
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

  it("detects every kind of literal and ignores anchors and comments", () => {
    const count = (line: string) =>
      isIgnoredLine(line)
        ? 0
        : PATTERNS.reduce((n, { re }) => n + Array.from(line.matchAll(re)).length, 0)
    for (const bad of [
      'className="text-rose-700"',
      'className="bg-violet-60"',
      'className="from-teal-400"',
      "color: oklch(0.5 0.1 200)",
      "background: hwb(200 0% 0%)",
      'style={{ color: "white" }}',
      "color: white;",
      'className="bg-[white]"',
      'fill="#fff"',
      "const c = '#a1b2c3'",
    ]) {
      expect(count(bad), bad).toBeGreaterThan(0)
    }
    for (const ok of [
      '<a href="#add">Add</a>',
      "// color: white",
      " * text-rose-700",
      "&#8212; dash",
      "/products/item#reviews",
      'className="text-error bg-paper"',
    ]) {
      expect(count(ok), ok).toBe(0)
    }
  })

  it("keeps every allowlist reason non-empty", () => {
    for (const [file, reason] of Object.entries(ALLOWLIST)) {
      expect(reason.length, file).toBeGreaterThanOrEqual(20)
    }
  })
})
