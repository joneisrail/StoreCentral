import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"

type OrderDetailsProps = {
  order: HttpTypes.StoreOrder
  showStatus?: boolean
}

const OrderDetails = ({ order, showStatus }: OrderDetailsProps) => {
  const formatStatus = (str: string) => {
    const formatted = str.split("_").join(" ")

    return formatted.slice(0, 1).toUpperCase() + formatted.slice(1)
  }

  return (
    <div className="border-b border-line pb-6">
      <Text className="text-warm-grey">
        We have sent the order confirmation details to{" "}
        <span
          className="text-charcoal font-semibold"
          data-testid="order-email"
        >
          {order.email}
        </span>
        .
      </Text>
      <Text className="mt-2 text-warm-grey">
        Order date:{" "}
        <span data-testid="order-date">
          {new Date(order.created_at).toDateString()}
        </span>
      </Text>
      <Text className="mt-2 text-gold-deep font-semibold">
        Order number: <span data-testid="order-id">{order.display_id}</span>
      </Text>

      <div className="flex flex-wrap items-center text-small-regular gap-x-4 gap-y-1 mt-4">
        {showStatus && (
          <>
            <Text className="text-warm-grey">
              Order status:{" "}
              <span className="text-charcoal" data-testid="order-status">
                {formatStatus(order.fulfillment_status)}
              </span>
            </Text>
            <Text className="text-warm-grey">
              Payment status:{" "}
              <span
                className="text-charcoal"
                data-testid="order-payment-status"
              >
                {formatStatus(order.payment_status)}
              </span>
            </Text>
          </>
        )}
      </div>
    </div>
  )
}

export default OrderDetails
