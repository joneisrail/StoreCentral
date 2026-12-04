"use client"

import { useToggleRefinement } from "react-instantsearch"

import { IN_STOCK_ATTRIBUTE } from "./attributes"

/**
 * Narrows to products with at least one purchasable variant. Hides itself when
 * the current results cannot be split by availability.
 */
const AvailabilityToggle = () => {
  const { value, refine, canRefine } = useToggleRefinement({
    attribute: IN_STOCK_ATTRIBUTE,
    on: true,
  })

  if (!canRefine) {
    return null
  }

  return (
    <label className="flex min-h-[44px] cursor-pointer items-center gap-x-2 border-t border-line pt-1">
      <input
        type="checkbox"
        checked={value.isRefined}
        onChange={() => refine(value)}
        className="h-4 w-4 shrink-0 accent-gold-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
        data-testid="in-stock-toggle"
      />
      <span className="text-sm text-charcoal">
        In stock only
      </span>
      {typeof value.count === "number" && (
        <span className="text-small-regular text-warm-grey">
          ({value.count})
        </span>
      )}
    </label>
  )
}

export default AvailabilityToggle
