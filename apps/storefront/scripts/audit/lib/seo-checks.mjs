// Pure SEO checks on server-rendered HTML. Regexes only, no DOM dependency.
export const MAX_DESCRIPTION = 160

/** @param {string} s */
function decode(s) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
}

/**
 * Attributes of one tag's text (names lower-cased); double, single or unquoted values.
 * @param {string} tag
 * @returns {Record<string, string>}
 */
function attrs(tag) {
  /** @type {Record<string, string>} */
  const out = {}
  const re = /([^\s=/<>"']+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g
  let m
  while ((m = re.exec(tag))) out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "")
  return out
}

/** @param {string} html @param {string} name @returns {Array<Record<string, string>>} */
function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => attrs(m[0]))
}

/** @param {unknown} node @param {string[]} out */
function collectTypes(node, out) {
  if (Array.isArray(node)) {
    node.forEach((n) => collectTypes(n, out))
    return
  }
  if (!node || typeof node !== "object") return
  const o = /** @type {Record<string, unknown>} */ (node)
  const t = o["@type"]
  if (typeof t === "string") out.push(t)
  else if (Array.isArray(t)) out.push(...t.filter((x) => typeof x === "string"))
  if (o["@graph"]) collectTypes(o["@graph"], out)
}

/**
 * @param {string} html
 * @param {string} [_url]
 * @returns {{ title: string | null, description: string | null, canonical: string | null, robots: string | null, lang: string | null, jsonLd: { count: number, types: string[], invalid: number }, issues: string[] }}
 */
export function checkSeo(html, _url) {
  const src = typeof html === "string" ? html : ""
  const titleM = src.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)
  const title = titleM ? decode(titleM[1]).trim() || null : null
  const metas = tags(src, "meta")
  const metaContent = (/** @type {string} */ n) => metas.find((a) => a.name?.toLowerCase() === n)?.content ?? null
  const description = metaContent("description")
  const robots = metaContent("robots")
  const canonical =
    tags(src, "link").find((a) => a.rel?.toLowerCase().split(/\s+/).includes("canonical"))?.href ?? null
  const lang = tags(src, "html")[0]?.lang || null

  /** @type {string[]} */
  const types = []
  let count = 0
  let invalid = 0
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi
  let m
  while ((m = re.exec(src))) {
    if (attrs(m[1])["type"]?.toLowerCase() !== "application/ld+json") continue
    count++
    try {
      collectTypes(JSON.parse(m[2]), types)
    } catch {
      invalid++
    }
  }

  /** @type {string[]} */
  const issues = []
  if (!title) issues.push("missing title")
  if (!description) issues.push("missing meta description")
  else if (description.length > MAX_DESCRIPTION) {
    issues.push(`meta description is ${description.length} characters (over ${MAX_DESCRIPTION})`)
  }
  if (!canonical) issues.push("missing canonical link")
  if (!lang) issues.push("missing html lang")
  if (invalid) issues.push(`${invalid} unparseable JSON-LD block${invalid === 1 ? "" : "s"}`)
  return { title, description, canonical, robots, lang, jsonLd: { count, types, invalid }, issues }
}
