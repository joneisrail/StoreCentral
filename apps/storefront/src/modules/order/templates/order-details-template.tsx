"use client"

import { XMark } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OrderDetails from "@modules/order/components/order-details"
import OrderSummary from "@modules/order/components/order-summary"
import type { OrderTracking } from "@lib/util/tracking"
import ShippingDetails from "@modules/order/components/shipping-details"
import React from "react"

type OrderDetailsTemplateProps = {
  order: HttpTypes.StoreOrder
  tracking?: OrderTracking[]
}

const OrderDetailsTemplate: React.FC<OrderDetailsTemplateProps> = ({
  order,
  tracking = [],
}) => {
  return (
    <div className="flex flex-col justify-center gap-y-4">
      <div className="flex flex-wrap gap-2 justify-between items-center">
        <h1 className="font-serif text-2xl-semi text-charcoal">Order details</h1>
        <LocalizedClientLink
          href="/account/orders"
          className="flex gap-2 items-center min-h-[44px] text-warm-grey hover:text-gold-deep"
          data-testid="back-to-overview-button"
        >
          <XMark /> Back to overview
        </LocalizedClientLink>
      </div>
      <div
        className="flex flex-col gap-4 h-full bg-paper w-full min-w-0 break-words"
        data-testid="order-details-container"
      >
        <OrderDetails order={order} showStatus />
        <Items order={order} />
        <ShippingDetails order={order} tracking={tracking} />
        <OrderSummary order={order} />
        <Help />
      </div>
    </div>
  )
}

export default OrderDetailsTemplate
