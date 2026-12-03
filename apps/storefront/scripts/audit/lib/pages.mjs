/**
 * @param {{ productHandle: string | null, collectionHandle: string | null }} lookup
 * @returns {Array<{ id: string, path: string, kind: "page" | "product" | "collection" }>}
 */
export function buildPageList(lookup) {
  /** @type {Array<{ id: string, path: string, kind: "page" | "product" | "collection" }>} */
  const pages = [
    { id: "home", path: "/", kind: "page" },
    { id: "store", path: "/store", kind: "page" },
    { id: "fragrance", path: "/fragrance", kind: "page" },
    { id: "family", path: "/fragrance/woody", kind: "page" },
    { id: "finder", path: "/fragrance/finder?family=woody", kind: "page" },
    { id: "search", path: "/search", kind: "page" },
    { id: "cart", path: "/cart", kind: "page" },
    { id: "signin", path: "/account", kind: "page" },
  ]
  if (lookup.productHandle) {
    pages.push({ id: "product", path: `/products/${encodeURIComponent(lookup.productHandle)}`, kind: "product" })
  }
  if (lookup.collectionHandle) {
    pages.push({
      id: "collection",
      path: `/collections/${encodeURIComponent(lookup.collectionHandle)}`,
      kind: "collection",
    })
  }
  return pages
}
