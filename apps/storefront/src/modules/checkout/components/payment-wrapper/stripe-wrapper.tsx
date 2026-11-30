"use client"

import { Stripe, StripeElementsOptions } from "@stripe/stripe-js"
import { Elements } from "@stripe/react-stripe-js"
import { HttpTypes } from "@medusajs/types"
import { createContext } from "react"

type StripeWrapperProps = {
  paymentSession: HttpTypes.StorePaymentSession
  stripeKey?: string
  stripePromise: Promise<Stripe | null> | null
  children: React.ReactNode
}

/** True only inside a ready Stripe `Elements` provider. */
export const StripeContext = createContext(false)

/** True when a Stripe session exists but card entry cannot be set up. */
export const StripeSetupFailedContext = createContext(false)

const StripeWrapper: React.FC<StripeWrapperProps> = ({
  paymentSession,
  stripeKey,
  stripePromise,
  children,
}) => {
  const clientSecret = paymentSession?.data?.client_secret as
    | string
    | undefined

  // A missing key or client secret must not crash the checkout with a raw
  // message: card entry and the place-order button simply stay unavailable.
  if (!stripeKey || !stripePromise || !clientSecret) {
    console.error("Checkout Stripe setup incomplete")
    return (
      <StripeSetupFailedContext.Provider value={true}>
        <StripeContext.Provider value={false}>{children}</StripeContext.Provider>
      </StripeSetupFailedContext.Provider>
    )
  }

  const options: StripeElementsOptions = { clientSecret }

  // Elements ignores a changed clientSecret after mount, so a new payment
  // session (a new PaymentIntent) must remount it.
  return (
    <StripeContext.Provider value={true}>
      <Elements key={clientSecret} options={options} stripe={stripePromise}>
        {children}
      </Elements>
    </StripeContext.Provider>
  )
}

export default StripeWrapper
