/**
 * The fixed fragrance-family vocabulary. Same twelve entries, in the same
 * order, as the backend's `scripts/helpers/fragrance-families.ts`; a test pins
 * both to `__fixtures__/fragrance-families.json`. Families are only ever set by
 * the owner on `metadata.fragrance_family`; nothing is inferred.
 */
export type FragranceFamily = { slug: string; label: string }

export const FRAGRANCE_FAMILIES: ReadonlyArray<FragranceFamily> = [
  { slug: "fresh", label: "Fresh" },
  { slug: "woody", label: "Woody" },
  { slug: "oriental", label: "Oriental" },
  { slug: "floral", label: "Floral" },
  { slug: "citrus", label: "Citrus" },
  { slug: "sweet", label: "Sweet" },
  { slug: "gourmand", label: "Gourmand" },
  { slug: "aquatic", label: "Aquatic" },
  { slug: "aromatic", label: "Aromatic" },
  { slug: "spicy", label: "Spicy" },
  { slug: "oud", label: "Oud" },
  { slug: "vanilla", label: "Vanilla" },
]

/** Exact lowercase slugs only: "Woody" and "WOODY" are not a family. */
export function familyFromSlug(slug: string): FragranceFamily | undefined {
  return FRAGRANCE_FAMILIES.find((f) => f.slug === slug)
}

export function familyHref(slug: string): string {
  return `/fragrance/${slug}`
}
