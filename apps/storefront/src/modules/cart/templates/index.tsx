import ItemsTemplate from "./items"
import Summary from "./summary"
import EmptyCartMessage from "../components/empty-cart-message"
import SignInPrompt from "../components/sign-in-prompt"
import { HttpTypes } from "@medusajs/types"

const CartTemplate = ({
  cart,
  customer,
  notice,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  /** Fixed text only (see cartNoticeFor). */
  notice?: string | null
}) => {
  return (
    <div className="py-10 small:py-12">
      <div className="content-container" data-testid="cart-container">
        {notice && (
          <div
            role="alert"
            className="pb-6 text-error text-small-regular"
            data-testid="cart-error"
          >
            {notice}
          </div>
        )}
        {cart?.items?.length ? (
          <>
            <h1 className="mb-8 break-words font-serif text-4xl font-light text-charcoal">
              Cart
            </h1>
            <div className="grid grid-cols-1 gap-y-10 small:grid-cols-[minmax(0,1fr)_360px] small:items-start small:gap-x-12">
              {/* min-w-0: the grid track never grows past the viewport to fit the table. */}
              <div
                className="min-w-0 flex flex-col gap-y-6"
                data-testid="cart-items-column"
              >
                {!customer && <SignInPrompt />}
                <ItemsTemplate cart={cart} />
              </div>
              <div
                className="min-w-0 small:sticky small:top-[calc(72px+1.5rem)]"
                data-testid="cart-summary-column"
              >
                {cart.region && (
                  <div className="rounded-soft border border-line bg-paper p-6">
                    <Summary cart={cart} />
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <EmptyCartMessage />
        )}
      </div>
    </div>
  )
}

export default CartTemplate
