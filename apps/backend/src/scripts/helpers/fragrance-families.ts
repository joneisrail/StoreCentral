/**
 * The fixed fragrance-family vocabulary used by the storefront family pages and
 * finder. Pure helpers, no Medusa imports. Families are only ever set by the
 * owner (CSV import); nothing is inferred from product names.
 */
export const FRAGRANCE_FAMILIES: ReadonlyArray<{ slug: string; label: string }> = [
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

const BY_LOWER = new Map(FRAGRANCE_FAMILIES.map((f) => [f.label.toLowerCase(), f.label]))

/** Canonical label for a family name (trimmed, case-insensitive), or null. */
export function canonicalFamily(input: string): string | null {
  return BY_LOWER.get((input ?? "").trim().toLowerCase()) ?? null
}

/**
 * Splits a CSV cell on `;` or `,`. Known families are canonical and
 * de-duplicated in order of first appearance; anything else is returned as
 * written (trimmed) in `unknown` and never guessed.
 */
export function parseFamilyCell(cell: string): { families: string[]; unknown: string[] } {
  const families: string[] = []
  const unknown: string[] = []
  for (const part of (cell ?? "").split(/[;,]/)) {
    const value = part.trim()
    if (!value) continue
    const label = canonicalFamily(value)
    if (label) {
      if (!families.includes(label)) families.push(label)
    } else if (!unknown.includes(value)) {
      unknown.push(value)
    }
  }
  return { families, unknown }
}
