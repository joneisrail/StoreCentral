// API, search latency and per-page backend request-count runner.
// Env: AUDIT_API_SAMPLES (default 30, measured requests per endpoint after one discarded warm-up),
// AUDIT_PAGES (comma list of page ids for request counting), AUDIT_SKIP_PAGES=1 (latency only),
// MEILI_URL + MEILI_SEARCH_KEY (a search-only key; the direct Meilisearch timing is skipped without both).
// Read-only against the shop. ctx.config carries the publishable key: it is only read here, and the saved
// result is built from explicit fields with headers redacted.
import { buildApiCases, countBackendRequests, evaluateCase, redactHeaders, SLOW_P95_MS, timeCase } from "./lib/api-cases.mjs"
import { close, gotoSettled, launchBrowser, navigationFailure, newPage } from "./lib/browser.mjs"

const PAGE_WIDTH = 1280

/** @param {string | undefined} raw @param {number} fallback */
function positiveInt(raw, fallback) {
  const n = Number.parseInt(raw ?? "", 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

/** @param {unknown} err */
const firstLine = (err) => String(err instanceof Error ? err.message : err).split("\n")[0]

/**
 * Load one page and record the backend-origin requests the browser made (client side only).
 * @param {any} browser @param {string} url @param {string} backendUrl
 */
async function countPage(browser, url, backendUrl) {
  const page = await newPage(browser, { width: PAGE_WIDTH })
  /** @type {Array<{ method: string, url: string }>} */
  const seen = []
  page.on("request", (/** @type {any} */ req) => seen.push({ method: req.method(), url: req.url() }))
  try {
    const nav = await gotoSettled(page, url)
    const failed = navigationFailure(nav)
    if (failed) return { status: nav.status, failed }
    return { status: nav.status, failed: null, ...countBackendRequests(seen, backendUrl) }
  } catch (err) {
    return { status: null, failed: firstLine(err) }
  } finally {
    await page.context().close().catch(() => {})
  }
}

/**
 * @param {{ config: { backendUrl: string, baseUrl: string, publishableKey: string | null, chromePath: string | null }, pages: Array<{ id: string, path: string, kind: string }>, warnings?: string[] }} ctx
 */
export async function run(ctx) {
  const samples = positiveInt(process.env.AUDIT_API_SAMPLES, 30)
  const handles = {
    productHandle: ctx.pages.find((p) => p.kind === "product")?.path.split("/").pop() ?? null,
  }
  // the page list holds the encoded handle; decode it for the case builder, which encodes again
  if (handles.productHandle) handles.productHandle = decodeURIComponent(handles.productHandle)
  const cases = buildApiCases(ctx.config, { ...handles, collectionHandle: null }, process.env)
  const meiliRan = cases.some((c) => c.id === "meili-search")

  const endpoints = []
  for (const c of cases) {
    let result = await timeCase(c, samples)
    // a run with no successful sample is repeated once, then reported as failed
    if (!result.samples.length) result = await timeCase(c, samples)
    const ev = evaluateCase(result)
    endpoints.push({
      id: c.id,
      method: c.method,
      url: c.url,
      headers: redactHeaders(c.headers),
      requested: samples,
      okSamples: ev.samples.length,
      errors: ev.errors,
      statuses: ev.statuses,
      stats: ev.stats,
      slow: ev.slow,
      failed: ev.samples.length === 0,
    })
    const s = ev.stats
    console.log(`[audit] api ${c.id}: ${s ? `p50 ${s.p50} ms, p95 ${s.p95} ms` : "no successful samples"}, errors ${ev.errors}${ev.slow ? " SLOW" : ""}`)
  }

  /** @type {Array<Record<string, unknown>>} */
  const pageRequests = []
  if (process.env.AUDIT_SKIP_PAGES !== "1") {
    const only = (process.env.AUDIT_PAGES ?? "").split(",").map((s) => s.trim()).filter(Boolean)
    const pages = only.length ? ctx.pages.filter((p) => only.includes(p.id)) : ctx.pages
    const browser = await launchBrowser(ctx.config)
    try {
      for (const spec of pages) {
        const url = spec.path === "/" ? ctx.config.baseUrl : `${ctx.config.baseUrl}${spec.path}`
        let r = await countPage(browser, url, ctx.config.backendUrl)
        if (r.failed) r = await countPage(browser, url, ctx.config.backendUrl) // repeated once, then failed
        pageRequests.push({ id: spec.id, path: spec.path, ...r })
        console.log(`[audit] api page ${spec.id}: ${r.failed ? `failed (${r.failed})` : `${/** @type {any} */ (r).total} client-side backend requests`}`)
      }
    } finally {
      await close(browser)
    }
  }

  return {
    kind: "api",
    generatedAt: new Date().toISOString(),
    label:
      "local run on this machine against the local backend and a production storefront build; no network or CDN latency is included.",
    tool: { samplesPerEndpoint: samples, warmupDiscarded: 1, slowP95Ms: SLOW_P95_MS, pageWidth: PAGE_WIDTH },
    endpoints,
    flagged: endpoints.filter((e) => e.slow).map((e) => e.id),
    meilisearchDirect: meiliRan
      ? { ran: true }
      : { ran: false, reason: "skipped: MEILI_URL and MEILI_SEARCH_KEY (a search-only key) are not both set" },
    pageRequests,
    pageRequestsNote:
      "Counts are client-side only: requests the browser sent to the backend origin while loading the page. Backend calls made by the Next.js server while rendering (SSR) never reach the browser and are not included, so a page's real backend request count is higher than shown.",
  }
}
