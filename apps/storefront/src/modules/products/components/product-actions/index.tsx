"use client"

import { addLineAction } from "@lib/data/checkout-actions"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { availabilityLabel, getAvailability } from "@lib/util/variant-stock"
import { useToast } from "@modules/common/components/toast"
import { useIntersection } from "@lib/hooks/use-in-view"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import Divider from "@modules/common/components/divider"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import { isEqual } from "lodash"
import { useParams, usePathname, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import WishlistButton from "@modules/wishlist/components/wishlist-button"
import ProductPrice from "../product-price"
import MobileActions from "./mobile-actions"
import { useRouter } from "next/navigation"
import BuyNowButton from "./buy-now-button"
import QuantitySelector from "./quantity-selector"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt) => {
    if (varopt.option_id) acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

export default function ProductActions({
  product,
  disabled,
}: ProductActionsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [options, setOptions] = useState<Record<string, string | undefined>>({})
  const [isAdding, setIsAdding] = useState(false)
  const [buyNowPending, setBuyNowPending] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const { toast } = useToast()
  const countryCode = useParams().countryCode as string

  // If there is only 1 variant, preselect the options
  useEffect(() => {
    if (product.variants?.length === 1) {
      const variantOptions = optionsAsKeymap(product.variants[0].options)
      setOptions(variantOptions ?? {})
    }
  }, [product.variants])

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  // update the options when a variant is selected
  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  //check if the selected options produce a valid variant
  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString())
    const value = isValidVariant ? selectedVariant?.id : null

    if (params.get("v_id") === value) {
      return
    }

    if (value) {
      params.set("v_id", value)
    } else {
      params.delete("v_id")
    }

    router.replace(pathname + "?" + params.toString())
  }, [selectedVariant, isValidVariant])

  const availability = getAvailability(selectedVariant)
  const inStock = availability.state !== "out_of_stock"

  // keep the chosen quantity within the new variant's limit
  useEffect(() => {
    const limit = Math.min(10, availability.max ?? 10)
    setQuantity((q) => Math.min(Math.max(1, q), Math.max(1, limit)))
  }, [availability.max])

  const actionsRef = useRef<HTMLDivElement>(null)

  const inView = useIntersection(actionsRef, "0px")

  // Set synchronously, so a second click in the same tick (before the
  // disabled state renders) adds nothing.
  const addInFlight = useRef(false)

  // add the selected variant to the cart
  const handleAddToCart = async () => {
    if (!selectedVariant?.id || addInFlight.current) return null

    addInFlight.current = true
    setIsAdding(true)

    try {
      const result = await addLineAction({
        variantId: selectedVariant.id,
        quantity,
        countryCode,
      })
      // The action revalidates the carts tag, but router.refresh() does not
      // re-render the layout in this setup (Next 15.5): the cart badge and
      // drawer stay stale. Replacing the current URL fetches it fresh.
      if (result.ok) {
        const query = searchParams.toString()
        // Deferred so it runs after Next has applied the action's own response.
        setTimeout(() => {
          router.replace(query ? `${pathname}?${query}` : pathname)
        }, 250)
      } else {
        toast({
          title: "Couldn't add to cart",
          description: result.error,
          tone: "error",
        })
      }
    } catch {
      toast({
        title: "Couldn't add to cart",
        description: CHECKOUT_ERROR_MESSAGES.unknown,
        tone: "error",
      })
    } finally {
      addInFlight.current = false
      setIsAdding(false)
    }
  }

  return (
    <>
      <div className="flex flex-col gap-y-2" ref={actionsRef}>
        <div>
          {(product.variants?.length ?? 0) > 1 && (
            <div className="flex flex-col gap-y-4">
              {(product.options || []).map((option) => {
                return (
                  <div key={option.id}>
                    <OptionSelect
                      option={option}
                      current={options[option.id]}
                      updateOption={setOptionValue}
                      title={option.title ?? ""}
                      data-testid="product-options"
                      disabled={!!disabled || isAdding}
                    />
                  </div>
                )
              })}
              <Divider />
            </div>
          )}
        </div>

        <ProductPrice product={product} variant={selectedVariant} />

        {selectedVariant && (
          <div className="flex flex-col gap-y-1 text-sm text-charcoal">
            <p data-testid="availability">{availabilityLabel(availability)}</p>
            {selectedVariant.sku && (
              <p className="text-warm-grey" data-testid="product-sku">
                SKU: {selectedVariant.sku}
              </p>
            )}
          </div>
        )}

        <QuantitySelector
          value={quantity}
          onChange={setQuantity}
          max={availability.max}
        />

        <div className="flex items-center gap-x-2">
          <Button
            onClick={handleAddToCart}
            disabled={
              !inStock ||
              !selectedVariant ||
              !!disabled ||
              isAdding ||
              buyNowPending ||
              !isValidVariant
            }
            variant="primary"
            className="h-11 min-h-[44px] flex-1"
            isLoading={isAdding}
            data-testid="add-product-button"
          >
            {!selectedVariant
              ? "Select variant"
              : !inStock || !isValidVariant
              ? "Out of stock"
              : "Add to cart"}
          </Button>
          <WishlistButton productId={product.id} />
        </div>
        <BuyNowButton
          variantId={selectedVariant?.id}
          quantity={quantity}
          onPendingChange={setBuyNowPending}
          disabled={
            !inStock || !selectedVariant || !!disabled || isAdding || !isValidVariant
          }
        />
        <MobileActions
          product={product}
          variant={selectedVariant}
          options={options}
          updateOptions={setOptionValue}
          inStock={inStock}
          handleAddToCart={handleAddToCart}
          isAdding={isAdding}
          show={!inView}
          optionsDisabled={!!disabled || isAdding}
        />
      </div>
    </>
  )
}
