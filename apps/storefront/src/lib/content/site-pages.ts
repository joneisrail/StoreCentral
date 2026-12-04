// Links to the store's informational pages. Every value ships empty because
// those pages are not built yet; a link renders only once its path is set here.
export type SitePageKey = "contact" | "privacy" | "terms" | "customerService"

export const sitePages: Record<SitePageKey, string | null> = {
  contact: null,
  privacy: null,
  terms: null,
  customerService: null,
}

// Returns the trimmed internal path for a page, or null when it is not set.
// Only paths that start with a single "/" are accepted, so an external or
// protocol-relative URL can never be rendered as a storefront link.
export const getSitePageHref = (
  key: SitePageKey,
  pages: Record<SitePageKey, string | null> = sitePages
): string | null => {
  const value = pages[key]
  if (typeof value !== "string") return null
  const href = value.trim()
  if (!href.startsWith("/") || href.startsWith("//")) return null
  return href
}
