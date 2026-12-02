// Lighthouse runner. Env: AUDIT_RUNS (default 3), AUDIT_PAGES (comma list of page ids), AUDIT_PRESETS (default "mobile,desktop").
// Each page is run AUDIT_RUNS times per preset; a failed run is repeated once, then recorded as failed (never thrown).
// ctx.config is only read here, never copied into the result.
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { resolveChromePath } from "./lib/config.mjs"
import { aggregateRuns, extractLighthouse } from "./lib/lighthouse-result.mjs"
import { evaluateScores } from "./lib/targets.mjs"
import { LIGHTHOUSE_VERSION } from "./versions.mjs"

const RUN_TIMEOUT_MS = 240_000

/** @param {string | undefined} raw @param {number} fallback */
function positiveInt(raw, fallback) {
  const n = Number.parseInt(raw ?? "", 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

/**
 * One Lighthouse CLI run. Returns the parsed lhr, or null with a reason. A non-zero exit is ignored
 * when the JSON was written (Windows EPERM while deleting Chrome's temp profile).
 * @param {{ url: string, preset: string, chromePath: string, tmpDir: string }} o
 * @returns {{ lhr: any | null, error: string | null }}
 */
function runOnce({ url, preset, chromePath, tmpDir }) {
  const out = path.join(tmpDir, `lh-${process.pid}-${Date.now()}.json`)
  const args = [
    "--yes",
    `lighthouse@${LIGHTHOUSE_VERSION}`,
    `"${url}"`,
    "--output=json",
    `--output-path="${out}"`,
    `--chrome-path="${chromePath}"`,
    '--chrome-flags="--headless=new --no-sandbox"',
    "--only-categories=performance,accessibility,best-practices,seo",
    "--quiet",
  ]
  if (preset === "desktop") args.push("--preset=desktop")
  try {
    const res = spawnSync("npx", args, { shell: true, encoding: "utf8", timeout: RUN_TIMEOUT_MS })
    if (fs.existsSync(out)) {
      try {
        return { lhr: JSON.parse(fs.readFileSync(out, "utf8")), error: null }
      } catch (err) {
        return { lhr: null, error: `unreadable Lighthouse JSON: ${err instanceof Error ? err.message : err}` }
      }
    }
    const why = res.error ? res.error.message : `exit ${res.status}: ${(res.stderr ?? "").trim().split(/\r?\n/).slice(-2).join(" ")}`
    return { lhr: null, error: `no Lighthouse output (${why})` }
  } catch (err) {
    return { lhr: null, error: err instanceof Error ? err.message : String(err) }
  } finally {
    try {
      fs.rmSync(out, { force: true })
    } catch {
      // temp cleanup is best effort
    }
  }
}

/** Run, and repeat once on failure. @returns {{ result: import("./lib/lighthouse-result.mjs").LighthouseExtract, userAgent: string | null }} */
function runWithRetry(/** @type {Parameters<typeof runOnce>[0]} */ o) {
  /** @type {import("./lib/lighthouse-result.mjs").LighthouseExtract | null} */
  let last = null
  let userAgent = null
  for (let attempt = 0; attempt < 2; attempt++) {
    const { lhr, error } = runOnce(o)
    if (lhr) {
      userAgent = lhr.environment?.hostUserAgent ?? userAgent
      last = extractLighthouse(lhr)
    } else {
      last = {
        status: null,
        failed: error ?? "unknown failure",
        scores: aggregateRuns([]).scores,
        metrics: aggregateRuns([]).metrics,
      }
    }
    if (!last.failed) break
  }
  return { result: /** @type {import("./lib/lighthouse-result.mjs").LighthouseExtract} */ (last), userAgent }
}

/** @param {{ config: any, pages: Array<{ id: string, path: string, kind: string }> }} ctx */
export async function run(ctx) {
  const chromePath = resolveChromePath(ctx.config)
  if (!chromePath) throw new Error("Chrome not found: set CHROME_PATH")
  const runs = positiveInt(process.env.AUDIT_RUNS, 3)
  const only = (process.env.AUDIT_PAGES ?? "").split(",").map((s) => s.trim()).filter(Boolean)
  const presets = (process.env.AUDIT_PRESETS ?? "mobile,desktop")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s === "mobile" || s === "desktop")
  const pages = only.length ? ctx.pages.filter((p) => only.includes(p.id)) : ctx.pages
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-lh-"))
  /** @type {string | null} */
  let chromeUserAgent = null
  const out = []
  try {
    for (const page of pages) {
      const url = page.path === "/" ? ctx.config.baseUrl : `${ctx.config.baseUrl}${page.path}`
      for (const preset of presets) {
        const results = []
        for (let i = 0; i < runs; i++) {
          const { result, userAgent } = runWithRetry({ url, preset, chromePath, tmpDir })
          chromeUserAgent = userAgent ?? chromeUserAgent
          results.push(result)
          console.log(`[audit] lighthouse ${page.id} ${preset} run ${i + 1}/${runs}: ${result.failed ?? "ok"}`)
        }
        const agg = aggregateRuns(results)
        const allFailed = agg.failedRuns === results.length
        const firstFailure = results.find((r) => r.failed)
        out.push({
          id: `${page.id} (${preset})`,
          pageId: page.id,
          path: page.path,
          preset,
          status: results.find((r) => r.status !== null)?.status ?? null,
          failed: allFailed,
          failure: allFailed ? firstFailure?.failed ?? null : null,
          failedRuns: agg.failedRuns,
          runs: results.length,
          scores: agg.scores,
          metrics: agg.metrics,
          evaluation: allFailed ? null : evaluateScores(agg.scores),
        })
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
  return {
    kind: "lighthouse",
    generatedAt: new Date().toISOString(),
    label: "local run: machine, Chrome and production build are this machine's; real-user Core Web Vitals and production hosting are not measured. Total Blocking Time is the lab proxy for INP.",
    tool: { lighthouse: LIGHTHOUSE_VERSION, chrome: chromeUserAgent, runsPerPreset: runs, aggregate: "median of non-failed runs" },
    pages: out,
  }
}
