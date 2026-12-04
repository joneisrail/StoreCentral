import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Checkout",
}

export default async function Checkout() {
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  const customer = await retrieveCustomer()

  return (
    <div className="content-container py-12">
      <h1 className="mb-8 font-serif text-3xl font-light text-charcoal">
        Checkout
      </h1>
      <div className="grid grid-cols-1 small:grid-cols-[minmax(0,1fr)_416px] small:items-start gap-y-8 small:gap-x-12">
        <div className="min-w-0">
          <PaymentWrapper cart={cart}>
            <CheckoutForm cart={cart} customer={customer} />
          </PaymentWrapper>
        </div>
        <div className="min-w-0 small:sticky small:top-[calc(72px+1.5rem)]">
          <CheckoutSummary cart={cart} />
        </div>
      </div>
    </div>
  )
}
