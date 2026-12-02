// SEO validation: fetches each audited page's server-rendered HTML (no browser, no JavaScript), runs checkSeo,
// and records the status of /sitemap.xml and /robots.txt. Read-only. A 404 for the sitemap or robots.txt is
// expected until Phase 11 and is reported as Phase 11 work, never fixed here.
import { checkSeo } from "./lib/seo-checks.mjs"

const TIMEOUT_MS = 30_000
export const PHASE_11_NOTE = "expected until Phase 11 (sitemap, robots, canonicals, structured data); not fixed in Phase 12"

/** @param {unknown} err */
const firstLine = (err) => String(err instanceof Error ? err.message : err).split("\n")[0]

/**
 * Fetch one page's HTML and check it. A non-2xx status or a fetch error is "failed" with its status, never a pass.
 * @param {string} id @param {string} path @param {string} url @param {typeof fetch} [fetchFn]
 */
export async function auditPage(id, path, url, fetchFn = fetch) {
  try {
    const res = await fetchFn(url, { redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "text/html" } })
    if (!res.ok) return { id, path, url, status: res.status, failed: `HTTP ${res.status}` }
    const seo = checkSeo(await res.text(), url)
    return { id, path, url, status: res.status, failed: null, ...seo }
  } catch (err) {
    return { id, path, url, status: null, failed: firstLine(err) }
  }
}

/**
 * Decide from status, content type and body whether a root file really exists (a soft-404 HTML page with
 * status 200 does not count).
 * @param {{ kind: "sitemap" | "robots", status: number | null, contentType: string | null, body: string }} p
 * @returns {{ present: boolean, reason: string | null }}
 */
export function classifyProbe({ kind, status, contentType, body }) {
  if (status === null || status < 200 || status >= 300) return { present: false, reason: `HTTP ${status}` }
  const html = /text\/html/i.test(contentType ?? "")
  if (kind === "sitemap") {
    if (/<urlset[ \t\r\n>]|<sitemapindex[ \t\r\n>]/i.test(body)) return { present: true, reason: null }
    return { present: false, reason: `status ${status} but body has no <urlset> or <sitemapindex> (content type ${contentType ?? "unknown"})` }
  }
  if (html) return { present: false, reason: `status ${status} but served as text/html, not robots.txt text` }
  if (!/^\s*user-agent\s*:/im.test(body)) return { present: false, reason: `status ${status} but body has no User-agent line` }
  return { present: true, reason: null }
}

/**
 * Status and content check of a root file such as /sitemap.xml or /robots.txt.
 * @param {string} origin @param {string} file @param {typeof fetch} [fetchFn]
 */
export async function probeFile(origin, file, fetchFn = fetch) {
  const url = `${origin}${file}`
  try {
    const res = await fetchFn(url, { redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) })
    const body = await res.text().catch(() => "")
    const contentType = res.headers?.get?.("content-type") ?? null
    const finalUrl = res.url || url
    const { present, reason } = classifyProbe({ kind: file.includes("sitemap") ? "sitemap" : "robots", status: res.status, contentType, body })
    return {
      file,
      url,
      finalUrl,
      status: res.status,
      contentType,
      present,
      reason,
      note: present ? null : res.status === 404 ? PHASE_11_NOTE : reason,
    }
  } catch (err) {
    return { file, url, finalUrl: null, status: null, contentType: null, present: false, reason: firstLine(err), note: firstLine(err) }
  }
}

/**
 * @param {{ config: { baseUrl: string }, pages: Array<{ id: string, path: string, kind: string }>, warnings?: string[] }} ctx
 */
export async function run(ctx) {
  const { baseUrl } = ctx.config
  const pages = []
  for (const spec of ctx.pages) {
    const url = spec.path === "/" ? baseUrl : `${baseUrl}${spec.path}`
    let r = await auditPage(spec.id, spec.path, url)
    if (r.failed) r = await auditPage(spec.id, spec.path, url) // repeated once, then failed
    pages.push(r)
    console.log(
      `[audit] seo ${spec.id}: ${r.failed ? `failed (${r.failed})` : `${/** @type {any} */ (r).issues.length} issue(s)`}`
    )
  }
  if (!pages.some((p) => !p.failed)) {
    throw new Error(
      pages.length
        ? `seo audit failed: no page could be fetched (${pages.map((p) => `${p.id}: ${p.failed}`).join("; ")})`
        : "seo audit failed: no pages to audit"
    )
  }
  const origin = new URL(baseUrl).origin
  const files = [await probeFile(origin, "/sitemap.xml"), await probeFile(origin, "/robots.txt")]
  for (const f of files) console.log(`[audit] seo ${f.file}: ${f.status ?? "no response"} ${f.contentType ?? ""} present=${f.present}${f.reason ? ` (${f.reason})` : ""}`)
  return {
    kind: "seo",
    generatedAt: new Date().toISOString(),
    label: "local run against the production storefront build; server-rendered HTML only (no JavaScript executed).",
    baseUrl,
    collectionPageAudited: ctx.pages.some((p) => p.kind === "collection"),
    warnings: ctx.warnings ?? [],
    pages,
    files,
    failedPages: pages.filter((p) => p.failed).map((p) => p.id),
    pagesWithIssues: pages.filter((p) => !p.failed && /** @type {any} */ (p).issues.length).map((p) => p.id),
  }
}
