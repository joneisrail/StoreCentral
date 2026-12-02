// Usage: node scripts/audit/run.mjs <all|lighthouse|a11y|api|bundle|flows|seo>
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
  seo: "./seo.mjs",
}

/**
 * Replace every occurrence of each non-empty secret.
 * @param {string} text @param {Array<string | null | undefined>} secrets
 */
export function scrub(text, secrets) {
  let out = String(text)
  for (const s of secrets) if (s) out = out.split(s).join("[redacted]")
  return out
}

/**
 * Serialise a result and write the stamped and latest files. Secret values are scrubbed from the
 * serialised text first, so no file written here can contain the publishable key.
 * @param {string} outDir @param {string} kind @param {unknown} result @param {Array<string | null | undefined>} secrets
 */
export function writeResult(outDir, kind, result, secrets) {
  fs.mkdirSync(outDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const body = scrub(JSON.stringify(result, null, 2) ?? "null", secrets)
  fs.writeFileSync(path.join(outDir, `${kind}-${stamp}.json`), body)
  fs.writeFileSync(path.join(outDir, `latest-${kind}.json`), body)
  return body
}

/**
 * Real loader: the module, or null when its file does not exist.
 * @param {string} kind
 */
async function defaultLoad(kind) {
  const file = path.resolve(HERE, KINDS[/** @type {keyof typeof KINDS} */ (kind)])
  if (!fs.existsSync(file)) return null
  return import(pathToFileURL(file).href)
}

/**
 * Run kinds one after another. A throwing kind is recorded as failed (first line of the message,
 * scrubbed) and the remaining kinds still run.
 * @param {string[]} kinds @param {object} ctx
 * @param {{ outDir?: string, secrets?: Array<string | null | undefined>, load?: (kind: string) => Promise<any>, log?: (m: string) => void, error?: (m: string) => void }} [opts]
 * @returns {Promise<Array<{ kind: string, status: "ok" | "failed" | "not-implemented", message?: string }>>}
 */
export async function runKinds(kinds, ctx, opts = {}) {
  const { outDir = OUT_DIR, secrets = [], load = defaultLoad, log = console.log, error = console.error } = opts
  /** @type {Array<{ kind: string, status: "ok" | "failed" | "not-implemented", message?: string }>} */
  const outcomes = []
  for (const kind of kinds) {
    try {
      const mod = await load(kind)
      if (!mod) {
        log(`[audit] ${kind}: not implemented yet (module does not exist)`)
        outcomes.push({ kind, status: "not-implemented" })
        continue
      }
      const result = await mod.run(ctx)
      writeResult(outDir, kind, result, secrets)
      log(`[audit] ${kind}: saved .audit/latest-${kind}.json`)
      outcomes.push({ kind, status: "ok" })
    } catch (err) {
      const message = scrub(String(err instanceof Error ? err.message : err).split("\n")[0], secrets)
      error(`[audit] ${kind}: FAILED: ${message}`)
      outcomes.push({ kind, status: "failed", message })
    }
  }
  return outcomes
}

/**
 * 1 when any kind failed, or when an explicitly requested kind does not exist; else 0.
 * @param {Array<{ status: string }>} outcomes @param {boolean} explicit
 */
export function exitCodeFor(outcomes, explicit) {
  return outcomes.some((o) => o.status === "failed" || (explicit && o.status === "not-implemented")) ? 1 : 0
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
  for (const w of lookup.warnings) console.warn(`[audit] warning: ${scrub(w, [config.publishableKey])}`)
  // ctx.config keeps the publishable key: api.mjs and flows.mjs send it as a request header, so redacting it
  // would change them. The writer above scrubs the key from every saved file instead.
  const ctx = { config, pages: buildPageList(lookup), warnings: lookup.warnings }
  const explicit = kind !== "all"
  const outcomes = await runKinds(explicit ? [kind] : names, ctx, { secrets: [config.publishableKey] })
  if (!explicit) console.log("[audit] summary: " + outcomes.map((o) => `${o.kind} ${o.status}`).join(", "))
  process.exitCode = exitCodeFor(outcomes, explicit)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(scrub(String(err instanceof Error ? err.message : err), [process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY]))
    process.exit(1)
  })
}
