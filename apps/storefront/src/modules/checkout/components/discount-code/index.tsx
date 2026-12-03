"use client"

import { Badge, Heading, Input, Text } from "@modules/common/components/ui"
import React from "react"

import {
  applyPromotionAction,
  removePromotionAction,
} from "@lib/data/checkout-actions"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import Spinner from "@modules/common/icons/spinner"
import Trash from "@modules/common/icons/trash"
import ErrorMessage from "../error-message"

type DiscountCodeProps = {
  cart: HttpTypes.StoreCart
}

// Explicit 44 px touch targets at every width (the shared controls drop their
// minimum on large screens).
const TOUCH = "min-h-[44px]"

const DiscountCode: React.FC<DiscountCodeProps> = ({ cart }) => {
  const [isOpen, setIsOpen] = React.useState(false)
  const [code, setCode] = React.useState("")
  const [errorMessage, setErrorMessage] = React.useState("")
  const [applying, setApplying] = React.useState(false)
  const [removing, setRemoving] = React.useState<string | null>(null)
  // Codes removed successfully, hidden until the revalidated cart arrives.
  const [removed, setRemoved] = React.useState<string[]>([])

  const promotions = (cart.promotions ?? []).filter(
    (promotion) => !promotion.code || !removed.includes(promotion.code)
  )

  // A fresh cart is the source of truth again.
  React.useEffect(() => {
    setRemoved([])
  }, [cart.promotions])

  const removePromotionCode = async (promotionCode: string) => {
    if (removing) {
      return
    }
    setErrorMessage("")
    setRemoving(promotionCode)
    try {
      const result = await removePromotionAction(promotionCode)
      if (result.ok) {
        setRemoved((prev) => [...prev, promotionCode])
      } else {
        setErrorMessage(result.error)
      }
    } catch {
      setErrorMessage(CHECKOUT_ERROR_MESSAGES.unknown)
    } finally {
      setRemoving(null)
    }
  }

  const addPromotionCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = code.trim()
    if (!trimmed || applying) {
      return
    }
    setErrorMessage("")
    setApplying(true)
    try {
      const result = await applyPromotionAction(trimmed)
      if (result.ok) {
        setCode("")
      } else {
        setErrorMessage(result.error)
      }
    } catch {
      setErrorMessage(CHECKOUT_ERROR_MESSAGES.unknown)
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="w-full flex flex-col">
      <div className="txt-medium">
        <form onSubmit={addPromotionCode} className="w-full mb-5">
          <div className="flex gap-x-1 my-2 items-center">
            <button
              onClick={() => setIsOpen(!isOpen)}
              type="button"
              aria-expanded={isOpen}
              aria-controls="promotion-input"
              className={`${TOUCH} txt-medium text-gold-deep hover:text-charcoal underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2`}
              data-testid="add-discount-button"
            >
              Add Promotion Code(s)
            </button>
          </div>

          {isOpen && (
            <div className="flex w-full gap-x-2">
              <Input
                className={`size-full ${TOUCH}`}
                id="promotion-input"
                name="code"
                type="text"
                aria-label="Promotion code"
                autoComplete="off"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                data-testid="discount-input"
              />
              <button
                type="submit"
                disabled={applying}
                className={`${TOUCH} inline-flex items-center justify-center gap-2 rounded-base border border-line-strong bg-paper px-4 font-medium text-charcoal transition-colors motion-reduce:transition-none hover:bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory disabled:opacity-50`}
                data-testid="discount-apply-button"
              >
                {applying && <Spinner />}
                Apply
              </button>
            </div>
          )}
          <ErrorMessage
            error={errorMessage}
            data-testid="discount-error-message"
          />
        </form>

        {promotions.length > 0 && (
          <div className="w-full flex items-center">
            <div className="flex flex-col w-full">
              <Heading className="txt-medium mb-2 text-charcoal">
                Promotion(s) applied:
              </Heading>

              {promotions.map((promotion) => {
                return (
                  <div
                    key={promotion.id}
                    className="flex items-center justify-between w-full max-w-full mb-2"
                    data-testid="discount-row"
                  >
                    <Text className="flex gap-x-1 items-baseline txt-small-plus w-4/5 pr-1">
                      <span className="truncate" data-testid="discount-code">
                        <Badge
                          color={promotion.is_automatic ? "green" : "grey"}
                        >
                          {promotion.code}
                        </Badge>{" "}
                        (
                        {promotion.application_method?.value !== undefined &&
                          promotion.application_method.currency_code !==
                            undefined && (
                            <>
                              {promotion.application_method.type ===
                              "percentage"
                                ? `${promotion.application_method.value}%`
                                : convertToLocale({
                                    amount: +promotion.application_method.value,
                                    currency_code:
                                      promotion.application_method
                                        .currency_code,
                                  })}
                            </>
                          )}
                        )
                        {/* {promotion.is_automatic && (
                          <Tooltip content="This promotion is automatically applied">
                            <InformationCircleSolid className="inline text-warm-grey" />
                          </Tooltip>
                        )} */}
                      </span>
                    </Text>
                    {!promotion.is_automatic && (
                      <button
                        type="button"
                        className={`${TOUCH} min-w-[44px] flex items-center justify-center disabled:opacity-50`}
                        disabled={removing !== null}
                        onClick={() => {
                          if (!promotion.code) {
                            return
                          }

                          removePromotionCode(promotion.code)
                        }}
                        data-testid="remove-discount-button"
                      >
                        {removing === promotion.code ? (
                          <Spinner />
                        ) : (
                          <Trash size={14} />
                        )}
                        <span className="sr-only">
                          Remove discount code {promotion.code} from order
                        </span>
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default DiscountCode
