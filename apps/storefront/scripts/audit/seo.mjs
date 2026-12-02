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
 * Status of a root file such as /sitemap.xml or /robots.txt.
 * @param {string} origin @param {string} file @param {typeof fetch} [fetchFn]
 */
export async function probeFile(origin, file, fetchFn = fetch) {
  const url = `${origin}${file}`
  try {
    const res = await fetchFn(url, { redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) })
    await res.text().catch(() => {})
    return { file, url, status: res.status, present: res.ok, note: res.ok ? null : res.status === 404 ? PHASE_11_NOTE : `HTTP ${res.status}` }
  } catch (err) {
    return { file, url, status: null, present: false, note: firstLine(err) }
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
  const origin = new URL(baseUrl).origin
  const files = [await probeFile(origin, "/sitemap.xml"), await probeFile(origin, "/robots.txt")]
  for (const f of files) console.log(`[audit] seo ${f.file}: ${f.status ?? "no response"}${f.note ? ` (${f.note})` : ""}`)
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
