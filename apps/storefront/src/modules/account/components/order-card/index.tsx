import { Button } from "@modules/common/components/ui"
import { useMemo } from "react"

import Thumbnail from "@modules/products/components/thumbnail"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

const formatStatus = (value: string) => {
  const text = value.split("_").join(" ")
  return text.slice(0, 1).toUpperCase() + text.slice(1)
}

// Delivered orders read as done, cancelled ones as inactive, the rest as live.
const statusTone = (value: string) => {
  if (value === "delivered" || value === "fulfilled") return "text-success"
  if (value === "canceled" || value === "cancelled") return "text-warm-grey"
  return "text-gold-deep"
}

type OrderCardProps = {
  order: HttpTypes.StoreOrder
}

const OrderCard = ({ order }: OrderCardProps) => {
  const numberOfLines = useMemo(() => {
    return (
      order.items?.reduce((acc, item) => {
        return acc + item.quantity
      }, 0) ?? 0
    )
  }, [order])

  const numberOfProducts = useMemo(() => {
    return order.items?.length ?? 0
  }, [order])

  return (
    <div className="flex flex-col" data-testid="order-card">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="font-serif font-light text-xl text-charcoal">
          #<span data-testid="order-display-id">{order.display_id}</span>
        </div>
        {order.fulfillment_status && (
          <span
            className={`inline-flex items-center rounded-full bg-line px-3 py-1 text-small-regular ${statusTone(order.fulfillment_status)}`}
            data-testid="order-status-badge"
          >
            {formatStatus(order.fulfillment_status)}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center divide-x divide-line text-small-regular text-warm-grey">
        <span className="pr-2" data-testid="order-created-at">
          {new Date(order.created_at).toDateString()}
        </span>
        <span className="px-2" data-testid="order-amount">
          {convertToLocale({
            amount: order.total,
            currency_code: order.currency_code,
          })}
        </span>
        <span className="pl-2">{`${numberOfLines} ${
          numberOfLines > 1 ? "items" : "item"
        }`}</span>
      </div>
      <div className="grid grid-cols-2 small:grid-cols-4 gap-4 my-4">
        {order.items?.slice(0, 3).map((i) => {
          return (
            <div
              key={i.id}
              className="flex flex-col gap-y-2 min-w-0"
              data-testid="order-item"
            >
              <Thumbnail
                thumbnail={i.thumbnail}
                images={[]}
                size="full"
                sizes="(min-width: 1024px) 25vw, 50vw"
              />
              <div className="flex items-center text-small-regular text-charcoal min-w-0">
                <span
                  className="text-charcoal font-semibold break-words min-w-0"
                  data-testid="item-title"
                >
                  {i.title}
                </span>
                <span className="ml-2">x</span>
                <span data-testid="item-quantity">{i.quantity}</span>
              </div>
            </div>
          )
        })}
        {numberOfProducts > 4 && (
          <div className="w-full h-full flex flex-col items-center justify-center">
            <span className="text-small-regular text-charcoal">
              + {numberOfLines - 4}
            </span>
            <span className="text-small-regular text-charcoal">more</span>
          </div>
        )}
      </div>
      <div className="flex justify-end">
        <LocalizedClientLink href={`/account/orders/details/${order.id}`}>
          <Button data-testid="order-details-link" variant="secondary">
            See details
          </Button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default OrderCard
