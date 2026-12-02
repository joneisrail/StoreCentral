// Bundle size report. Env: AUDIT_BUILD_LOG (saved `next build` log, required), AUDIT_ANALYZE_DIR (optional .next/static/chunks dir).
import fs from "node:fs"
import path from "node:path"
import { largestRoutes, parseBuildTable } from "./lib/bundle-parse.mjs"

/** @param {string} dir @returns {Array<{ file: string, sizeKb: number }>} */
function listChunks(dir) {
  /** @type {Array<{ file: string, sizeKb: number }>} */
  const files = []
  const walk = (/** @type {string} */ d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name.endsWith(".js")) {
        files.push({ file: path.relative(dir, p).split(path.sep).join("/"), sizeKb: Math.round((fs.statSync(p).size / 1000) * 10) / 10 })
      }
    }
  }
  walk(dir)
  return files.sort((a, b) => b.sizeKb - a.sizeKb).slice(0, 10)
}

/** @param {unknown} [_ctx] */
export async function run(_ctx) {
  const logPath = process.env.AUDIT_BUILD_LOG
  if (!logPath) throw new Error("AUDIT_BUILD_LOG is not set: point it at a saved `next build` log")
  const routes = parseBuildTable(fs.readFileSync(logPath, "utf8"))
  if (!routes.length) throw new Error(`no route table found in ${path.basename(logPath)}`)
  const analyzeDir = process.env.AUDIT_ANALYZE_DIR
  return {
    kind: "bundle",
    generatedAt: new Date().toISOString(),
    buildLog: path.basename(logPath),
    routeCount: routes.length,
    largestFirstLoad: largestRoutes(routes, 10),
    routes,
    largestChunks: analyzeDir ? listChunks(analyzeDir) : null,
    pages: [],
  }
}
