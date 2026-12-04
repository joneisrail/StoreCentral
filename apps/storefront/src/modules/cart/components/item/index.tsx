"use client"

import { Table, Text, clx } from "@modules/common/components/ui"
import { updateLineAction } from "@lib/data/checkout-actions"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { lineQuantityOptions, maxLineQuantity } from "@lib/util/variant-stock"
import { HttpTypes } from "@medusajs/types"
import CartItemSelect from "@modules/cart/components/cart-item-select"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LineItemUnitPrice from "@modules/common/components/line-item-unit-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Spinner from "@modules/common/icons/spinner"
import Thumbnail from "@modules/products/components/thumbnail"
import { useState } from "react"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  type?: "full" | "preview"
  currencyCode: string
}

const Item = ({ item, type = "full", currencyCode }: ItemProps) => {
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changeQuantity = async (quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 1 || updating) {
      return
    }
    setError(null)
    setUpdating(true)

    try {
      const result = await updateLineAction({ lineId: item.id, quantity })
      // On failure the line keeps the cart's quantity (the select is
      // controlled by it) and only the fixed text is shown.
      if (!result.ok) {
        setError(result.error)
      }
    } catch {
      setError(CHECKOUT_ERROR_MESSAGES.unknown)
    } finally {
      setUpdating(false)
    }
  }

  // Tracked stock without backorder caps the select; the server still rejects
  // anything it can't fulfil (the store cart API has no stock figure).
  const quantityOptions = lineQuantityOptions(
    maxLineQuantity(item.variant),
    item.quantity
  )

  return (
    <Table.Row className="w-full border-line align-top" data-testid="product-row">
      <Table.Cell
        className={clx("!pl-0 p-4 align-top", {
          "w-24": type === "preview",
          "pr-2 small:pr-4 small:w-24": type === "full",
        })}
      >
        <LocalizedClientLink
          href={`/products/${item.product_handle}`}
          className={clx("flex rounded-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory", {
            "w-16": type === "preview",
            "small:w-24 w-10": type === "full",
          })}
        >
          <Thumbnail
            thumbnail={item.thumbnail}
            images={item.variant?.product?.images}
            size="square"
            sizes="96px"
            alt={item.product_title ?? item.title}
          />
        </LocalizedClientLink>
      </Table.Cell>

      <Table.Cell
        className={clx("text-left min-w-0 break-words", {
          "px-2 small:px-4": type === "full",
        })}
        data-testid="product-title-cell"
      >
        <Text
          className="font-serif text-lg leading-snug text-charcoal break-words"
          data-testid="product-title"
        >
          {item.product_title}
        </Text>
        <LineItemOptions variant={item.variant} data-testid="product-variant" />
      </Table.Cell>

      {type === "full" && (
        <Table.Cell className="px-1 small:px-4 align-top">
          {/* Below `small`: the 44px delete target (icon left-aligned, so it
              keeps a visual gap) and a 44px select (badge and inner select
              both 44px) fill the 100px column. */}
          <div className="flex gap-0 small:gap-2 items-center small:w-28">
            <DeleteButton id={item.id} data-testid="product-delete-button" />
            <CartItemSelect
              value={item.quantity}
              onChange={(event) =>
                changeQuantity(parseInt(event.target.value, 10))
              }
              disabled={updating}
              aria-label={`Quantity for ${item.product_title ?? item.title}`}
              className="w-12 small:w-14 h-11 p-0 small:p-4"
              data-testid="product-select-button"
            >
              {quantityOptions.map((value) => (
                <option value={value} key={value}>
                  {value}
                </option>
              ))}
            </CartItemSelect>
            {/* The disabled select shows the update below `small`; the
                spinner would not fit the column there. */}
            {updating && (
              <span className="hidden small:inline-flex">
                <Spinner />
              </span>
            )}
          </div>
          <ErrorMessage error={error} data-testid="product-error-message" />
        </Table.Cell>
      )}

      {type === "full" && (
        <Table.Cell
          className="hidden small:table-cell"
          data-testid="product-unit-price-cell"
        >
          <LineItemUnitPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </Table.Cell>
      )}

      <Table.Cell
        className={clx("!pr-0", {
          "pl-2 small:pl-4 text-right": type === "full",
        })}
      >
        <span
          className={clx("!pr-0", {
            "flex flex-col items-end h-full justify-center": type === "preview",
          })}
        >
          {type === "preview" && (
            <span className="flex gap-x-1 ">
              <Text className="text-warm-grey">{item.quantity}x </Text>
              <LineItemUnitPrice
                item={item}
                style="tight"
                currencyCode={currencyCode}
              />
            </span>
          )}
          <LineItemPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </span>
      </Table.Cell>
    </Table.Row>
  )
}

export default Item
