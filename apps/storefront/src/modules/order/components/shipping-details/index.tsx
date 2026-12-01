import { convertToLocale } from "@lib/util/money"
import { type OrderTracking, safeTrackingUrl } from "@lib/util/tracking"
import { HttpTypes } from "@medusajs/types"
import { Heading, Text } from "@modules/common/components/ui"

import Divider from "@modules/common/components/divider"

type ShippingDetailsProps = {
  order: HttpTypes.StoreOrder
  tracking?: OrderTracking[]
}

export const TRACKING_WAITING_TEXT =
  "Tracking will appear here once your order ships."

const Tracking = ({ tracking }: { tracking: OrderTracking[] }) => {
  const fulfillments = tracking
  const hasLabels = fulfillments.some((f) => f.labels.length > 0)

  return (
    <div className="mt-8 flex flex-col gap-y-3" data-testid="order-tracking">
      <Text className="txt-medium-plus text-charcoal">Tracking</Text>
      {!hasLabels ? (
        <Text
          className="txt-medium text-warm-grey"
          data-testid="tracking-waiting"
        >
          {TRACKING_WAITING_TEXT}
        </Text>
      ) : (
        <ul className="flex flex-col gap-y-4">
          {fulfillments.map((fulfillment, index) => (
            <li
              key={fulfillment.id}
              className="flex flex-col gap-y-1"
              data-testid="fulfillment-tracking"
            >
              {fulfillments.length > 1 && (
                <Text className="txt-medium text-charcoal">
                  Shipment {index + 1}
                </Text>
              )}
              {fulfillment.labels.length === 0 ? (
                <Text className="txt-medium text-warm-grey">
                  {TRACKING_WAITING_TEXT}
                </Text>
              ) : (
                fulfillment.labels.map((label, labelIndex) => {
                  const href = safeTrackingUrl(label.tracking_url)
                  return (
                    <Text
                      key={`${fulfillment.id}-${labelIndex}`}
                      className="txt-medium text-warm-grey break-all"
                      data-testid="tracking-entry"
                    >
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center min-h-[44px] text-charcoal underline hover:text-gold-deep"
                          data-testid="tracking-link"
                        >
                          {label.tracking_number ?? "Track shipment"}
                        </a>
                      ) : (
                        <span data-testid="tracking-number">
                          {label.tracking_number}
                        </span>
                      )}
                    </Text>
                  )
                })
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const ShippingDetails = ({ order, tracking = [] }: ShippingDetailsProps) => {
  return (
    <div>
      <Heading level="h2" className="flex flex-row text-2xl my-6 text-charcoal">
        Delivery
      </Heading>
      <div className="flex flex-col small:flex-row items-start gap-x-8 gap-y-6">
        <div
          className="flex flex-col w-full small:w-1/3 min-w-0 break-words"
          data-testid="shipping-address-summary"
        >
          <Text className="txt-medium-plus text-charcoal mb-1">
            Shipping Address
          </Text>
          <Text className="txt-medium text-warm-grey">
            {order.shipping_address?.first_name}{" "}
            {order.shipping_address?.last_name}
          </Text>
          <Text className="txt-medium text-warm-grey">
            {order.shipping_address?.address_1}{" "}
            {order.shipping_address?.address_2}
          </Text>
          <Text className="txt-medium text-warm-grey">
            {order.shipping_address?.postal_code},{" "}
            {order.shipping_address?.city}
          </Text>
          <Text className="txt-medium text-warm-grey">
            {order.shipping_address?.country_code?.toUpperCase()}
          </Text>
        </div>

        <div
          className="flex flex-col w-full small:w-1/3 min-w-0 break-words"
          data-testid="shipping-contact-summary"
        >
          <Text className="txt-medium-plus text-charcoal mb-1">Contact</Text>
          <Text className="txt-medium text-warm-grey">
            {order.shipping_address?.phone}
          </Text>
          <Text className="txt-medium text-warm-grey">{order.email}</Text>
        </div>

        <div
          className="flex flex-col w-full small:w-1/3 min-w-0 break-words"
          data-testid="shipping-method-summary"
        >
          <Text className="txt-medium-plus text-charcoal mb-1">Method</Text>
          <Text className="txt-medium text-warm-grey">
            {(order.shipping_methods?.[0] as { name?: string })?.name} (
            {convertToLocale({
              amount: order.shipping_methods?.[0]?.total ?? 0,
              currency_code: order.currency_code,
            })}
            )
          </Text>
        </div>
      </div>
      <Tracking tracking={tracking} />
      <Divider className="mt-8" />
    </div>
  )
}

export default ShippingDetails
