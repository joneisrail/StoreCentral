import { median } from "./stats.mjs"
import { TARGETS } from "./targets.mjs"

const CATEGORIES = Object.keys(TARGETS)
const METRIC_KEYS = ["lcp", "cls", "tbt", "fcp", "si", "transferBytes", "requests"]

/**
 * @typedef {{ status: number | null, failed: string | null, scores: Record<string, number | null>,
 *   metrics: Record<string, number | null> }} LighthouseExtract
 */

/** @returns {Record<string, number | null>} */
const nullScores = () => Object.fromEntries(CATEGORIES.map((c) => [c, null]))
/** @returns {Record<string, number | null>} */
const nullMetrics = () => Object.fromEntries(METRIC_KEYS.map((k) => [k, null]))

/** @param {any} v @returns {number | null} */
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null)

/**
 * Reduce a Lighthouse result (lhr) to the fields the audit reports.
 * A runtimeError, a missing main-document status or a non-2xx status gives `failed` and null scores.
 * @param {any} lhr
 * @returns {LighthouseExtract}
 */
export function extractLighthouse(lhr) {
  const items = lhr?.audits?.["network-requests"]?.details?.items
  const requests = Array.isArray(items) ? items : []
  const mainUrls = [lhr?.mainDocumentUrl, lhr?.finalDisplayedUrl].filter(Boolean)
  const main = mainUrls.map((u) => requests.find((r) => r.url === u)).find(Boolean)
  /** @type {number | null} */
  const status = num(main?.statusCode)

  /** @type {string | null} */
  let failed = null
  if (lhr?.runtimeError) {
    failed = `${lhr.runtimeError.code ?? "RUNTIME_ERROR"}: ${lhr.runtimeError.message ?? "Lighthouse reported a runtime error"}`
  } else if (status === null) {
    failed = "main document status not found in network requests"
  } else if (status < 200 || status >= 300) {
    failed = `HTTP ${status}`
  }
  if (failed) return { status, failed, scores: nullScores(), metrics: nullMetrics() }

  const scores = nullScores()
  for (const c of CATEGORIES) {
    const s = num(lhr?.categories?.[c]?.score)
    scores[c] = s === null ? null : Math.round(s * 100)
  }
  const v = (/** @type {string} */ id) => num(lhr?.audits?.[id]?.numericValue)
  return {
    status,
    failed: null,
    scores,
    metrics: {
      lcp: v("largest-contentful-paint"),
      cls: v("cumulative-layout-shift"),
      tbt: v("total-blocking-time"),
      fcp: v("first-contentful-paint"),
      si: v("speed-index"),
      transferBytes: v("total-byte-weight"),
      requests: requests.length,
    },
  }
}

/**
 * Median per field over the non-failed runs.
 * @param {LighthouseExtract[]} runs
 */
export function aggregateRuns(runs) {
  const ok = runs.filter((r) => !r.failed)
  const med = (/** @type {(r: LighthouseExtract) => number | null} */ pick) => {
    const vals = ok.map(pick).filter((x) => x !== null)
    return median(/** @type {number[]} */ (vals))
  }
  const scores = nullScores()
  for (const c of CATEGORIES) scores[c] = med((r) => r.scores[c])
  const metrics = nullMetrics()
  for (const k of METRIC_KEYS) metrics[k] = med((r) => r.metrics[k])
  return { scores, metrics, failedRuns: runs.length - ok.length }
}
