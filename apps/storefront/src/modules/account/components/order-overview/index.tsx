"use client"

import OrderCard from "../order-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"

const OrderOverview = ({ orders }: { orders: HttpTypes.StoreOrder[] }) => {
  if (orders?.length) {
    return (
      <div className="flex flex-col w-full border-t border-line">
        {orders.map((o) => (
          <div
            key={o.id}
            className="border-b border-line py-6"
          >
            <OrderCard order={o} />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div
      className="w-full flex flex-col items-center gap-y-4 border-t border-line py-12 text-center"
      data-testid="no-orders-container"
    >
      <h2 className="font-serif font-light text-2xl text-charcoal">No orders yet</h2>
      <p className="text-base-regular text-warm-grey">
        When you place an order it will appear here.
      </p>
      <LocalizedClientLink
        href="/store"
        className="inline-flex min-h-[44px] items-center rounded-soft text-charcoal underline underline-offset-4 hover:text-gold-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
        data-testid="continue-shopping-button"
      >
        Start shopping
      </LocalizedClientLink>
    </div>
  )
}

export default OrderOverview
