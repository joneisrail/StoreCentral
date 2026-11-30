import { listCartShippingMethods } from "@lib/data/fulfillment"
import { listCartPaymentMethods } from "@lib/data/payment"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { HttpTypes } from "@medusajs/types"
import Addresses from "@modules/checkout/components/addresses"
import Payment from "@modules/checkout/components/payment"
import Review from "@modules/checkout/components/review"
import Shipping from "@modules/checkout/components/shipping"

export default async function CheckoutForm({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) {
  if (!cart) {
    return null
  }

  const shippingMethods = await listCartShippingMethods(cart.id)
  const paymentMethods = await listCartPaymentMethods(cart.region?.id ?? "")

  return (
    <div className="w-full grid grid-cols-1 gap-y-8">
      <Addresses cart={cart} customer={customer} />

      {shippingMethods ? (
        <Shipping cart={cart} availableShippingMethods={shippingMethods} />
      ) : (
        <p
          className="txt-medium text-rose-700"
          data-testid="shipping-unavailable"
        >
          {CHECKOUT_ERROR_MESSAGES.shipping_unavailable}
        </p>
      )}

      {/* A failed provider list shows the step's "unavailable" text. */}
      <Payment cart={cart} availablePaymentMethods={paymentMethods ?? []} />

      <Review cart={cart} />
    </div>
  )
}
