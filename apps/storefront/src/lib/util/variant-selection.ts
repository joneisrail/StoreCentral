import { HttpTypes } from "@medusajs/types"
import { isEqual } from "lodash"

export type OptionSelection = Record<string, string | undefined>

/** Maps a variant's options to `{ [optionId]: value }`. */
export const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt) => {
    if (varopt.option_id) acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

/** The variant whose options exactly equal the selection, if any. */
export const findVariantByOptions = (
  variants: HttpTypes.StoreProductVariant[] | null | undefined,
  selection: OptionSelection
) => {
  return variants?.find((v) => isEqual(optionsAsKeymap(v.options), selection))
}
