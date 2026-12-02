// Usage: node scripts/audit/run.mjs <all|lighthouse|a11y|api|bundle|flows>
// Each kind module (beside this file) exports `run(ctx)` and returns a JSON-serialisable result.
// To add a kind, add one line to KINDS.
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { loadConfig } from "./lib/config.mjs"
import { lookupHandles } from "./lib/lookup.mjs"
import { buildPageList } from "./lib/pages.mjs"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.resolve(HERE, "..", "..", ".audit")

/** kind -> module file beside this script (loaded lazily) */
export const KINDS = {
  lighthouse: "./lighthouse.mjs",
  a11y: "./a11y.mjs",
  api: "./api.mjs",
  bundle: "./bundle.mjs",
  flows: "./flows.mjs",
}

/** @param {string} kind @param {object} ctx */
async function runKind(kind, ctx) {
  const file = path.resolve(HERE, KINDS[/** @type {keyof typeof KINDS} */ (kind)])
  if (!fs.existsSync(file)) {
    console.log(`[audit] ${kind}: not implemented yet (${path.basename(file)} does not exist)`)
    return false
  }
  const mod = await import(pathToFileURL(file).href)
  const result = await mod.run(ctx)
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const body = JSON.stringify(result, null, 2)
  fs.writeFileSync(path.join(OUT_DIR, `${kind}-${stamp}.json`), body)
  fs.writeFileSync(path.join(OUT_DIR, `latest-${kind}.json`), body)
  console.log(`[audit] ${kind}: saved .audit/latest-${kind}.json`)
  return true
}

async function main() {
  const kind = process.argv[2] ?? "all"
  const names = Object.keys(KINDS)
  if (kind !== "all" && !names.includes(kind)) {
    console.error(`[audit] unknown kind "${kind}". Use one of: all, ${names.join(", ")}`)
    process.exit(2)
  }
  const config = loadConfig(process.env)
  const lookup = await lookupHandles(config)
  for (const w of lookup.warnings) console.warn(`[audit] warning: ${w}`)
  const ctx = { config, pages: buildPageList(lookup), warnings: lookup.warnings }
  for (const k of kind === "all" ? names : [kind]) await runKind(k, ctx)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
