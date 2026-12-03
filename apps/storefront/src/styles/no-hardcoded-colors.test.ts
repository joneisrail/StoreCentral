import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { describe, expect, it } from "vitest"

// Files (posix paths relative to src) allowed to hold literal colours, with the reason.
const ALLOWLIST: Record<string, string> = {
  "app/[countryCode]/(main)/design-system/swatches.ts":
    "documents the literal palette values shown on the design-system preview page",
}

const SRC = join(__dirname, "..")
const SKIP_FILES = new Set(["styles/tokens.css", "styles/tokens.test.ts"])

const PATTERNS: { name: string; re: RegExp }[] = [
  { name: "white/black utility", re: /\b(bg|text|border|ring|from|to|via)-(white|black)\b/g },
  { name: "grey/gray utility", re: /\b(bg|text|border)-gr[ae]y-\d+\b/g },
  { name: "hex colour", re: /#[0-9a-fA-F]{3,8}\b/g },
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
      expect(reason.length, file).toBeGreaterThan(10)
    }
  })
})
