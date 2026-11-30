"use client"

import { isStripeLike } from "@lib/constants"
import { placeOrderAction } from "@lib/data/checkout-actions"
import {
  CHECKOUT_ERROR_MESSAGES,
  type CheckoutErrorCode,
  mapCheckoutError,
} from "@lib/util/checkout-errors"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import type { PaymentIntentResult } from "@stripe/stripe-js"
import React, { useContext, useRef, useState } from "react"
import ErrorMessage from "../error-message"
import { StripeContext } from "../payment-wrapper/stripe-wrapper"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  "data-testid": string
}

// Only Stripe card payments can place an order. The system default provider
// would authorize without charging anyone, so it never gets a button.
const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  "data-testid": dataTestId,
}) => {
  const stripeReady = useContext(StripeContext)

  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (session) => session.status === "pending" && isStripeLike(session.provider_id)
  )

  if (paymentSession && stripeReady) {
    return (
      <StripePaymentButton
        notReady={notReady}
        cart={cart}
        data-testid={dataTestId}
      />
    )
  }

  return (
    <Button disabled size="large" data-testid="payment-method-required">
      Select a payment method
    </Button>
  )
}

const isRedirect = (error: unknown) => {
  const digest = (error as { digest?: unknown } | null)?.digest
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")
}

const isPaid = (status?: string) =>
  status === "requires_capture" || status === "succeeded"

// Fixed text for an intent that came back neither paid nor with an error.
const UNPAID_STATUS: Record<string, CheckoutErrorCode> = {
  requires_payment_method: "card_declined",
  requires_action: "authentication_failed",
}

const StripePaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  // State updates land after the current tick; the ref stops a second click
  // in the same tick from confirming or placing the order twice.
  const inFlight = useRef(false)

  const stripe = useStripe()
  const elements = useElements()

  const disabled = !stripe || !elements

  // Lets the shopper try again; the cart is left as it is.
  const release = (message: string | null) => {
    inFlight.current = false
    setSubmitting(false)
    setErrorMessage(message)
  }

  const completeOrder = async () => {
    try {
      const result = await placeOrderAction(cart.id)
      if (result && !result.ok) {
        release(result.error)
      }
      // Otherwise the action redirects to the confirmation page; the button
      // stays locked while the navigation happens.
    } catch (error) {
      if (isRedirect(error)) {
        return
      }
      release(mapCheckoutError(error).message)
    }
  }

  const handlePayment = async () => {
    if (inFlight.current || !stripe || !elements || !cart || notReady) {
      return
    }
    inFlight.current = true
    setSubmitting(true)
    setErrorMessage(null)

    let outcome: PaymentIntentResult
    try {
      outcome = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/api/payment-return?cart_id=${cart.id}`,
          payment_method_data: {
            billing_details: {
              name:
                cart.billing_address?.first_name +
                " " +
                cart.billing_address?.last_name,
              address: {
                city: cart.billing_address?.city ?? undefined,
                country: cart.billing_address?.country_code ?? undefined,
                line1: cart.billing_address?.address_1 ?? undefined,
                line2: cart.billing_address?.address_2 ?? undefined,
                postal_code: cart.billing_address?.postal_code ?? undefined,
                state: cart.billing_address?.province ?? undefined,
              },
              email: cart.email,
              phone: cart.billing_address?.phone ?? undefined,
            },
          },
        },
        // Only leave the site when the selected method actually requires it, so
        // card payments still complete inline.
        redirect: "if_required",
      })
    } catch (error) {
      release(mapCheckoutError(error).message)
      return
    }

    const { error, paymentIntent } = outcome

    if (error) {
      // The intent may already be paid (for example a retried confirmation).
      if (isPaid(error.payment_intent?.status)) {
        await completeOrder()
        return
      }
      release(mapCheckoutError({ error }).message)
      return
    }

    const status = paymentIntent?.status
    if (isPaid(status)) {
      await completeOrder()
      return
    }

    if (status === "processing") {
      // The bank has not answered yet: keep the button locked so the payment
      // cannot be confirmed a second time.
      setErrorMessage(CHECKOUT_ERROR_MESSAGES.payment_processing)
      return
    }

    const code =
      status && Object.prototype.hasOwnProperty.call(UNPAID_STATUS, status)
        ? UNPAID_STATUS[status]
        : "unknown"
    release(CHECKOUT_ERROR_MESSAGES[code])
  }

  return (
    <>
      <Button
        disabled={disabled || notReady || submitting}
        onClick={handlePayment}
        size="large"
        isLoading={submitting}
        data-testid={dataTestId}
      >
        Place order
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="stripe-payment-error-message"
      />
    </>
  )
}

export default PaymentButton
