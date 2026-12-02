import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const STOREFRONT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..")

/** @param {string} p @returns {string | null} */
function defaultRead(p) {
  try {
    return fs.readFileSync(p, "utf8")
  } catch {
    return null
  }
}

/** @param {string} text @returns {Record<string, string>} */
function parseEnv(text) {
  /** @type {Record<string, string>} */
  const out = {}
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!m) continue
    let v = m[2]
    if (v.length >= 2 && (v[0] === '"' || v[0] === "'") && v[v.length - 1] === v[0]) v = v.slice(1, -1)
    out[m[1]] = v
  }
  return out
}

const stripSlash = (/** @type {string} */ u) => u.replace(/\/+$/, "")

/**
 * Environment wins, then .env.local, then .env.
 * @param {Record<string, string | undefined>} env
 * @param {(path: string) => string | null} [readFile]
 */
export function loadConfig(env, readFile = defaultRead) {
  const local = parseEnv(readFile(path.join(STOREFRONT_ROOT, ".env.local")) ?? "")
  const base = parseEnv(readFile(path.join(STOREFRONT_ROOT, ".env")) ?? "")
  const pick = (/** @type {string} */ k) => env[k] || local[k] || base[k] || null
  return {
    baseUrl: stripSlash(pick("AUDIT_BASE_URL") ?? "http://localhost:8000/us"),
    backendUrl: stripSlash(pick("AUDIT_BACKEND_URL") ?? pick("NEXT_PUBLIC_MEDUSA_BACKEND_URL") ?? "http://localhost:9000"),
    publishableKey: pick("NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY"),
    chromePath: env.CHROME_PATH || null,
  }
}

/**
 * CHROME_PATH if set, else the first standard install path that exists.
 * @param {{ chromePath: string | null }} config
 * @param {(p: string) => boolean} [exists]
 * @returns {string | null}
 */
export function resolveChromePath(config, exists = fs.existsSync) {
  if (config.chromePath) return config.chromePath
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ]
  return candidates.find((c) => exists(c)) ?? null
}
