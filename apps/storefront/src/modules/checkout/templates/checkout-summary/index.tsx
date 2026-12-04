import ItemsPreviewTemplate from "@modules/cart/templates/preview"
import DiscountCode from "@modules/checkout/components/discount-code"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import { HttpTypes } from "@medusajs/types"

const CheckoutSummary = ({ cart }: { cart: HttpTypes.StoreCart }) => {
  return (
    <div className="w-full bg-paper border border-line rounded-soft p-6 flex flex-col">
      <h2 className="font-serif text-2xl font-light text-charcoal">
        In your Cart
      </h2>
      <Divider className="my-6" />
      <CartTotals totals={cart} />
      <ItemsPreviewTemplate cart={cart} />
      <div className="my-6">
        <DiscountCode cart={cart} />
      </div>
    </div>
  )
}

export default CheckoutSummary
