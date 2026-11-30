import { HttpTypes } from "@medusajs/types"

export type Availability = {
  state: "in_stock" | "backorder" | "out_of_stock"
  max: number | null
}

export const getAvailability = (
  variant:
    | Pick<
        HttpTypes.StoreProductVariant,
        "manage_inventory" | "allow_backorder" | "inventory_quantity"
      >
    | undefined
): Availability => {
  if (!variant) {
    return { state: "out_of_stock", max: 0 }
  }
  if (!variant.manage_inventory) {
    return { state: "in_stock", max: null }
  }
  if (variant.allow_backorder) {
    return { state: "backorder", max: null }
  }
  const quantity = variant.inventory_quantity ?? 0
  if (quantity > 0) {
    return { state: "in_stock", max: quantity }
  }
  return { state: "out_of_stock", max: 0 }
}

export const availabilityLabel = (a: Availability): string => {
  if (a.state === "in_stock") return "In stock"
  if (a.state === "backorder") return "Available to order"
  return "Out of stock"
}

/** The most a cart line's quantity select ever offers. */
export const LINE_QUANTITY_LIMIT = 10

type StockFields = Partial<
  Pick<
    HttpTypes.StoreProductVariant,
    "manage_inventory" | "allow_backorder" | "inventory_quantity"
  >
>

/**
 * The highest quantity a cart line may be set to. Tracked stock without
 * backorder limits it to `inventory_quantity`; anything else (untracked,
 * backorder, or no stock data, which the store cart API does not compute)
 * falls back to LINE_QUANTITY_LIMIT and the server remains the final check.
 */
export const maxLineQuantity = (
  variant: StockFields | null | undefined
): number => {
  if (
    !variant ||
    !variant.manage_inventory ||
    variant.allow_backorder ||
    typeof variant.inventory_quantity !== "number"
  ) {
    return LINE_QUANTITY_LIMIT
  }
  return Math.max(0, Math.min(LINE_QUANTITY_LIMIT, variant.inventory_quantity))
}

/** The quantities a line's select offers: 1..max, plus the current one. */
export const lineQuantityOptions = (max: number, current: number): number[] => {
  const options = Array.from({ length: Math.max(1, max) }, (_, i) => i + 1)
  if (Number.isInteger(current) && current > options.length) {
    options.push(current)
  }
  return options
}
