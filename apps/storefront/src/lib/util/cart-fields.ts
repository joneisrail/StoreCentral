/**
 * The fields retrieveCart asks for by default. Every entry is prefixed, so
 * Medusa returns the default cart fields (totals, currency_code, ...) plus
 * these.
 */
export const DEFAULT_CART_FIELDS =
  "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name"

/**
 * Adds `completed_at` to a Medusa `fields` list without changing what else is
 * returned.
 *
 * In Medusa, a list where every entry starts with `+`, `*` or `-` is additive:
 * the default fields are kept, so the field must be added as `+completed_at`.
 * One plain (unprefixed) entry makes the whole list explicit, and Medusa then
 * returns only the listed fields. Appending a plain `completed_at` to the
 * additive default therefore drops total, subtotal, currency_code and
 * items.total. An explicit list (like `id,region_id`) already returns only
 * what it names, so plain `completed_at` is appended to it.
 */
export function withCompletedAt(fields: string): string {
  const entries = fields
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)

  if (entries.some((entry) => entry.replace(/^[+*-]/, "") === "completed_at")) {
    return fields
  }

  if (entries.length === 0) {
    return "+completed_at"
  }

  const additive = entries.every((entry) => /^[+*-]/.test(entry))
  return `${fields},${additive ? "+completed_at" : "completed_at"}`
}
