// Shared headless-Chrome helpers for the browser audits (a11y, api request counts, flows).
// playwright-core is NOT a repo dependency: it is resolved from the repo if present, else from
// PLAYWRIGHT_CORE_PATH (a node_modules directory or the package directory), else a clear error.
import fs from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { resolveChromePath } from "./config.mjs"

const HERE = path.dirname(fileURLToPath(import.meta.url))

export const DEFAULT_TIMEOUT_MS = 45_000
export const DEFAULT_SETTLE_MS = 3_000

/** @returns {any} the playwright-core module */
export function loadPlaywright() {
  const require = createRequire(import.meta.url)
  const tried = []
  /** @type {string[]} */
  const fromPaths = [HERE]
  const envPath = process.env.PLAYWRIGHT_CORE_PATH
  if (envPath) fromPaths.push(envPath, path.join(envPath, "playwright-core"))
  try {
    return require("playwright-core")
  } catch {
    tried.push("repo")
  }
  for (const base of fromPaths.slice(1)) {
    for (const candidate of [path.join(base, "playwright-core"), base]) {
      try {
        if (fs.existsSync(path.join(candidate, "package.json"))) return require(candidate)
      } catch {
        // try the next candidate
      }
    }
    tried.push(base)
  }
  throw new Error(`playwright-core not found (tried ${tried.join(", ")}). It is not a repo dependency: set PLAYWRIGHT_CORE_PATH to the node_modules directory that contains it.`)
}

/**
 * Headless real Chrome.
 * @param {{ chromePath: string | null }} config
 */
export async function launchBrowser(config) {
  const chromePath = resolveChromePath(config)
  if (!chromePath) throw new Error("Chrome not found: set CHROME_PATH")
  const { chromium } = loadPlaywright()
  return chromium.launch({ executablePath: chromePath, headless: true, args: ["--no-sandbox"] })
}

/**
 * The storefront remembers the colour mode in the `sc-mode` cookie (dark when absent). AUDIT_MODE=light|dark
 * pins it for a run; anything else leaves the cookie off so the storefront default applies.
 * @param {string | undefined} mode
 * @param {string} baseUrl
 * @returns {{ name: string, value: string, url: string } | null}
 */
export function modeCookie(mode, baseUrl) {
  if (mode !== "light" && mode !== "dark") return null
  return { name: "sc-mode", value: mode, url: new URL(baseUrl).origin }
}

/**
 * A fresh page in its own context (own cookies and storage) at a fixed viewport, device scale factor 1.
 * @param {any} browser
 * @param {{ width: number, height?: number }} size
 */
export async function newPage(browser, { width, height = 900 }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
  const cookie = modeCookie(process.env.AUDIT_MODE, process.env.AUDIT_BASE_URL || "http://localhost:8000/us")
  if (cookie) await context.addCookies([cookie])
  const page = await context.newPage()
  return page
}

/**
 * Navigate, wait for load, then network idle (best effort), then a short settle for hydration and late
 * paints. A timeout or navigation error returns `failed`; it never throws.
 * @param {any} page
 * @param {string} url
 * @param {{ timeoutMs?: number, settleMs?: number }} [opts]
 * @returns {Promise<{ status: number | null, failed?: string }>}
 */
export async function gotoSettled(page, url, { timeoutMs = DEFAULT_TIMEOUT_MS, settleMs = DEFAULT_SETTLE_MS } = {}) {
  const started = Date.now()
  try {
    const response = await page.goto(url, { waitUntil: "load", timeout: timeoutMs })
    const status = response ? response.status() : null
    const left = Math.max(1_000, timeoutMs - (Date.now() - started))
    try {
      await page.waitForLoadState("networkidle", { timeout: left })
    } catch {
      return { status, failed: `network did not go idle within ${Math.round(timeoutMs / 1000)} s` }
    }
    await page.waitForTimeout(settleMs)
    return { status }
  } catch (err) {
    const msg = err instanceof Error ? err.message.split("\n")[0] : String(err)
    return { status: null, failed: /timeout/i.test(msg) ? `timeout after ${Math.round(timeoutMs / 1000)} s` : msg }
  }
}

/** Close the page's context and the browser; never throws. @param {any} browser */
export async function close(browser) {
  try {
    for (const ctx of browser.contexts()) await ctx.close()
  } catch {
    // already closed
  }
  try {
    await browser.close()
  } catch {
    // already closed
  }
}

/**
 * Why a gotoSettled result must not be audited, or null when it is fine. A null response (status null
 * without `failed`) is a failure too: nothing was loaded.
 * @param {{ status: number | null, failed?: string }} nav
 * @returns {string | null}
 */
export function navigationFailure(nav) {
  if (nav.failed) return nav.failed
  if (nav.status === null || nav.status === undefined) return "no response (navigation returned no status)"
  if (nav.status >= 400) return `HTTP ${nav.status}`
  return null
}
