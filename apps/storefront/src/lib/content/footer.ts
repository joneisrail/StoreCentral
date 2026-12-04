/**
 * Owner-supplied footer content. Edit and redeploy (no admin UI). Every claim
 * must be true for the whole catalogue: the same line shows on every page.
 */
export type FooterTrustItem = string

const MAX_TRUST_ITEMS = 4

export const footerContent: { trustItems: FooterTrustItem[] } = {
  trustItems: [
    "100% Authentic Fragrances",
    "Multiple International Brands",
    "Secure Payments",
    "Fast Delivery",
  ],
}

/** Trimmed, non-blank items, at most four, in array order. */
export const getFooterTrustItems = (
  items: ReadonlyArray<FooterTrustItem> = footerContent.trustItems
): FooterTrustItem[] =>
  items
    .filter((i): i is string => typeof i === "string")
    .map((i) => i.trim())
    .filter(Boolean)
    .slice(0, MAX_TRUST_ITEMS)
