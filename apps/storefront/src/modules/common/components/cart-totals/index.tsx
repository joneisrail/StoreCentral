"use client"

import { convertToLocale } from "@lib/util/money"
import React from "react"

type CartTotalsProps = {
  totals: {
    total?: number | null
    subtotal?: number | null
    tax_total?: number | null
    currency_code: string
    item_subtotal?: number | null
    shipping_subtotal?: number | null
    discount_subtotal?: number | null
  }
}

const CartTotals: React.FC<CartTotalsProps> = ({ totals }) => {
  const {
    currency_code,
    total,
    tax_total,
    item_subtotal,
    shipping_subtotal,
    discount_subtotal,
  } = totals

  return (
    <div>
      <div className="flex flex-col gap-y-2 txt-medium text-warm-grey ">
        <div className="flex items-center justify-between gap-x-4">
          <span>Subtotal (excl. shipping and taxes)</span>
          <span
            className="shrink-0 text-right whitespace-nowrap"
            data-testid="cart-subtotal" data-value={item_subtotal || 0}>
            {convertToLocale({ amount: item_subtotal ?? 0, currency_code })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-x-4">
          <span>Shipping</span>
          <span
            className="shrink-0 text-right whitespace-nowrap"
            data-testid="cart-shipping" data-value={shipping_subtotal || 0}>
            {convertToLocale({ amount: shipping_subtotal ?? 0, currency_code })}
          </span>
        </div>
        {!!discount_subtotal && (
          <div className="flex items-center justify-between gap-x-4">
            <span>Discount</span>
            <span
              className="shrink-0 text-right whitespace-nowrap text-gold-deep"
              data-testid="cart-discount"
              data-value={discount_subtotal || 0}
            >
              -{" "}
              {convertToLocale({
                amount: discount_subtotal ?? 0,
                currency_code,
              })}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-x-4">
          <span className="flex gap-x-1 items-center ">Taxes</span>
          <span
            className="shrink-0 text-right whitespace-nowrap"
            data-testid="cart-taxes" data-value={tax_total || 0}>
            {convertToLocale({ amount: tax_total ?? 0, currency_code })}
          </span>
        </div>
      </div>
      <div className="h-px w-full border-b border-line my-4" />
      <div className="flex items-center justify-between gap-x-4 text-charcoal mb-2 txt-medium ">
        <span>Total</span>
        <span
          className="shrink-0 text-right whitespace-nowrap font-serif txt-xlarge-plus"
          data-testid="cart-total"
          data-value={total || 0}
        >
          {convertToLocale({ amount: total ?? 0, currency_code })}
        </span>
      </div>
      <div className="h-px w-full border-b border-line mt-4" />
    </div>
  )
}

export default CartTotals
