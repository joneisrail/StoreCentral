"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import type { HttpTypes } from "@medusajs/types"
import { addLineAction } from "@lib/data/checkout-actions"
import { getQuickViewProduct } from "@lib/data/quick-view"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { toBrandName } from "@lib/util/fragrance-profile"
import { availabilityLabel, getAvailability } from "@lib/util/variant-stock"
import {
  findVariantByOptions,
  type OptionSelection,
} from "@lib/util/variant-selection"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Modal from "@modules/common/components/modal"
import { useToast } from "@modules/common/components/toast"
import { Button } from "@modules/common/components/ui"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import ProductPrice from "@modules/products/components/product-price"
import Thumbnail from "@modules/products/components/thumbnail"

type QuickViewProps = {
  handle: string
  title: string
  open: boolean
  onClose: () => void
  countryCode: string
}

type LoadState =
  | { status: "idle" }
  | { status: "loading"; handle: string }
  | { status: "ready"; handle: string; product: HttpTypes.StoreProduct }
  | { status: "error"; handle: string; message: string }

const LOAD_ERROR = "We couldn't load this product."

const QuickView = ({
  handle,
  title,
  open,
  onClose,
  countryCode,
}: QuickViewProps) => {
  const router = useRouter()
  const { toast } = useToast()
  const [load, setLoad] = useState<LoadState>({ status: "idle" })
  const [options, setOptions] = useState<OptionSelection>({})
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const contentRef = useRef<HTMLDivElement>(null)
  const requestId = useRef(0)
  const startedFor = useRef<string | null>(null)
  const addInFlight = useRef(false)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      requestId.current += 1
      // StrictMode re-runs effects after this cleanup: let the load start again.
      startedFor.current = null
    }
  }, [])

  // A reopened dialog starts without the previous attempt's inline error.
  useEffect(() => {
    if (open) {
      setAddError(null)
    }
  }, [open])

  // Load once per handle, the first time the dialog opens for it. A newer
  // request (another handle) makes any slower earlier response a no-op.
  useEffect(() => {
    if (!open || startedFor.current === handle) {
      return
    }
    startedFor.current = handle
    const id = ++requestId.current
    setLoad({ status: "loading", handle })
    setOptions({})
    const apply = (next: LoadState) => {
      if (mounted.current && id === requestId.current) {
        setLoad(next)
      }
    }
    getQuickViewProduct({ handle, countryCode })
      .then((result) =>
        apply(
          result.ok
            ? { status: "ready", handle, product: result.product }
            : { status: "error", handle, message: result.error }
        )
      )
      .catch(() => apply({ status: "error", handle, message: LOAD_ERROR }))
  }, [open, handle, countryCode, reloadKey])

  // State from an earlier handle must never render for this one.
  const current = load.status !== "idle" && load.handle === handle ? load : null
  const product = current?.status === "ready" ? current.product : null
  const variants = product?.variants ?? []
  const hasChoice = variants.length > 1
  const selectedVariant =
    variants.length === 1
      ? variants[0]
      : findVariantByOptions(variants, options)
  const availability = getAvailability(selectedVariant)
  const soldOut =
    Boolean(selectedVariant) && availability.state === "out_of_stock"
  const canAdd = Boolean(selectedVariant) && !soldOut
  const allChosen = (product?.options ?? []).every((o) => options[o.id])
  const addLabel = selectedVariant
    ? soldOut
      ? "Sold out"
      : "Add to cart"
    : variants.length === 0 || allChosen
    ? "Unavailable"
    : "Select options"

  const onAdd = async () => {
    if (!selectedVariant?.id || !canAdd || addInFlight.current) {
      return
    }
    addInFlight.current = true
    setAdding(true)
    setAddError(null)
    try {
      const result = await addLineAction({
        variantId: selectedVariant.id,
        quantity: 1,
        countryCode,
      })
      if (result.ok) {
        toast({ title: "Added to cart", tone: "success" })
        router.refresh()
        onClose()
      } else {
        // The toast sits behind the dialog, so the error is also shown inline.
        setAddError(result.error)
        toast({
          title: "Couldn't add to cart",
          description: result.error,
          tone: "error",
        })
      }
    } catch {
      setAddError(CHECKOUT_ERROR_MESSAGES.unknown)
      toast({
        title: "Couldn't add to cart",
        description: CHECKOUT_ERROR_MESSAGES.unknown,
        tone: "error",
      })
    } finally {
      addInFlight.current = false
      if (mounted.current) {
        setAdding(false)
      }
    }
  }

  const retry = () => {
    startedFor.current = null
    setReloadKey((k) => k + 1)
    // The error block unmounts with the click; keep focus inside the dialog.
    contentRef.current?.focus()
  }

  const detailsLink = (
    <LocalizedClientLink
      href={`/products/${handle}`}
      data-testid="quick-view-details"
      className="inline-flex min-h-[44px] items-center text-sm text-charcoal underline underline-offset-4 hover:text-gold-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
    >
      View full details
    </LocalizedClientLink>
  )

  const brand = product ? toBrandName(product) : null

  return (
    <Modal isOpen={open} close={onClose} size="large" data-testid="quick-view">
      <Modal.Title>
        <span className="font-serif text-2xl font-light">{title}</span>
      </Modal.Title>
      <div
        ref={contentRef}
        tabIndex={-1}
        className="mt-4 max-h-[calc(75dvh-6rem)] overflow-y-auto focus:outline-none"
      >
        {!current || current.status === "loading" ? (
          <p
            role="status"
            data-testid="quick-view-loading"
            className="py-16 text-center text-sm text-warm-grey"
          >
            Loading…
          </p>
        ) : current.status === "error" ? (
          <div
            role="alert"
            data-testid="quick-view-error"
            className="flex flex-col items-start gap-y-2 py-4"
          >
            <p className="text-sm text-charcoal">{current.message}</p>
            <div className="flex flex-wrap items-center gap-x-4">
              <Button
                type="button"
                variant="secondary"
                className="min-h-[44px]"
                onClick={retry}
                data-testid="quick-view-retry"
              >
                Try again
              </Button>
              {detailsLink}
            </div>
          </div>
        ) : product ? (
          <div className="grid gap-6 small:grid-cols-2">
            <Thumbnail
              thumbnail={product.thumbnail}
              images={product.images}
              size="full"
              alt={product.title ?? title}
              sizes="(min-width: 1024px) 384px, 90vw"
            />
            <div className="flex min-w-0 flex-col gap-y-4">
              {brand && (
                <p
                  data-testid="quick-view-brand"
                  className="text-xs uppercase tracking-[0.18em] text-warm-grey"
                >
                  {brand}
                </p>
              )}

              {hasChoice &&
                (product.options ?? []).map((option) => (
                  <OptionSelect
                    key={option.id}
                    option={option}
                    current={options[option.id]}
                    updateOption={(optionId, value) => {
                      setAddError(null)
                      setOptions((prev) => ({ ...prev, [optionId]: value }))
                    }}
                    title={option.title ?? ""}
                    data-testid="quick-view-options"
                    disabled={adding}
                  />
                ))}

              <ProductPrice product={product} variant={selectedVariant} />

              {selectedVariant && (
                <p
                  data-testid="quick-view-availability"
                  className="text-sm text-charcoal"
                >
                  {availabilityLabel(availability)}
                </p>
              )}

              {addError && (
                <p
                  role="alert"
                  data-testid="quick-view-add-error"
                  className="text-sm text-charcoal"
                >
                  {addError}
                </p>
              )}

              <Button
                type="button"
                variant="primary"
                className="min-h-[44px] w-full"
                disabled={!canAdd || adding}
                isLoading={adding}
                onClick={onAdd}
                data-testid="quick-view-add"
              >
                {addLabel}
              </Button>
              {detailsLink}
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}

export default QuickView
