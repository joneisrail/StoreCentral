// Pure helpers for the flow audit: a sequential step runner and output scrubbing.
// Nothing here touches a browser, so it is unit tested; flows.mjs supplies the steps.

const REDACTED = "[redacted]"

/** @param {string} s */
const escapeRegExp = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * Replace every secret, any pk_/sk_ prefixed token and any Authorization header value with [redacted].
 * @param {string} text
 * @param {string[]} secrets
 */
export function scrub(text, secrets) {
  let out = String(text)
  for (const secret of [...secrets].filter((s) => s && s.trim()).sort((a, b) => b.length - a.length)) {
    out = out.replace(new RegExp(escapeRegExp(secret), "g"), REDACTED)
  }
  out = out.replace(/\b(?:pk|sk)_[A-Za-z0-9_]+/g, REDACTED)
  out = out.replace(/(authorization["']?\s*[:=]\s*)(?:(?:bearer|basic)\s+)?[^\s,;"']+/gi, `$1${REDACTED}`)
  return out
}

/**
 * Run steps in order; stop at the first failure and mark the rest skipped. A throw is a failure.
 * Every detail string is scrubbed before it is stored.
 * @param {Array<{ id: string, run: () => Promise<{ ok: boolean, detail?: string }> }>} steps
 * @param {{ secrets?: string[] }} [opts]
 * @returns {Promise<Array<{ id: string, ok: boolean, detail: string, ms: number, skipped?: true }>>}
 */
export async function runSteps(steps, { secrets = [] } = {}) {
  /** @type {Array<{ id: string, ok: boolean, detail: string, ms: number, skipped?: true }>} */
  const results = []
  let failed = false
  for (const step of steps) {
    if (failed) {
      results.push({ id: step.id, ok: false, detail: "skipped", ms: 0, skipped: true })
      continue
    }
    const started = Date.now()
    let ok = false
    let detail = ""
    try {
      const r = await step.run()
      ok = !!r.ok
      detail = r.detail ?? ""
    } catch (err) {
      ok = false
      detail = String(err instanceof Error ? err.message : err).split("\n")[0]
    }
    results.push({ id: step.id, ok, detail: scrub(detail, secrets), ms: Math.max(0, Math.round(Date.now() - started)) })
    if (!ok) failed = true
  }
  return results
}
