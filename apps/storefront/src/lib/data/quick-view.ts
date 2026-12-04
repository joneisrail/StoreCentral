"use server"

import { listProducts } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"

const GENERIC_ERROR = "We couldn't load this product."

// The fields the product page gets from listProducts' defaults, spelled out so
// quick view keeps working if those defaults change.
const QUICK_VIEW_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,*variants.images,*variants.options,+metadata,+tags,*categories,*categories.parent_category,+variants.sku"

export type QuickViewResult =
  | { ok: true; product: HttpTypes.StoreProduct }
  | { ok: false; error: string }

/** Loads one product for the catalog quick-view dialog; never throws. */
export async function getQuickViewProduct({
  handle,
  countryCode,
}: {
  handle: string
  countryCode: string
}): Promise<QuickViewResult> {
  if (!handle?.trim() || !countryCode) {
    return { ok: false, error: GENERIC_ERROR }
  }
  try {
    // listProducts resolves the region from the country code.
    const { response } = await listProducts({
      countryCode,
      queryParams: { handle, limit: 1, fields: QUICK_VIEW_FIELDS },
    })
    const product = response.products[0]
    return product ? { ok: true, product } : { ok: false, error: GENERIC_ERROR }
  } catch {
    return { ok: false, error: GENERIC_ERROR }
  }
}
