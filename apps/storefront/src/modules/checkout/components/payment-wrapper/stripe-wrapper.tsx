"use client"

import { Stripe, StripeElementsOptions } from "@stripe/stripe-js"
import { Elements } from "@stripe/react-stripe-js"
import { HttpTypes } from "@medusajs/types"
import { createContext, useEffect, useState } from "react"
import { buildStripeAppearance, type StripeMode } from "./stripe-appearance"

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

type ThemedAppearance = {
  mode: StripeMode
  appearance: StripeElementsOptions["appearance"]
}

// Stripe needs literal colour strings (CSS variables are not accepted), so the
// token values are read from the resolved styles at runtime. Light only when
// the mode is exactly "light", like `parseMode` in lib/util/color-mode.
function readThemedAppearance(): ThemedAppearance | null {
  if (typeof document === "undefined") {
    return null
  }
  const root = document.documentElement
  const mode: StripeMode = root.dataset.mode === "light" ? "light" : "dark"
  const styles = getComputedStyle(root)
  return {
    mode,
    appearance: buildStripeAppearance(
      (name) => styles.getPropertyValue(name).trim(),
      mode
    ),
  }
}

const StripeWrapper: React.FC<StripeWrapperProps> = ({
  paymentSession,
  stripeKey,
  stripePromise,
  children,
}) => {
  // Computed in the initialiser so Elements mounts once, already themed. The
  // server renders the same markup (options never reach the DOM), so there is
  // no hydration mismatch.
  const [themed, setThemed] = useState<ThemedAppearance | null>(
    readThemedAppearance
  )

  useEffect(() => {
    const observer = new MutationObserver(() => {
      const next = readThemedAppearance()
      setThemed((current) => (current?.mode === next?.mode ? current : next))
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-mode"],
    })
    return () => observer.disconnect()
  }, [])

  const clientSecret = paymentSession?.data?.client_secret as string | undefined

  // A missing key or client secret must not crash the checkout with a raw
  // message: card entry and the place-order button simply stay unavailable.
  if (!stripeKey || !stripePromise || !clientSecret) {
    console.error("Checkout Stripe setup incomplete")
    return (
      <StripeSetupFailedContext.Provider value={true}>
        <StripeContext.Provider value={false}>
          {children}
        </StripeContext.Provider>
      </StripeSetupFailedContext.Provider>
    )
  }

  const options: StripeElementsOptions = {
    clientSecret,
    ...(themed ? { appearance: themed.appearance } : {}),
  }

  // Elements ignores a changed clientSecret (and fonts) after mount, so a new
  // payment session (a new PaymentIntent) must remount it. Any other option,
  // appearance included, is applied to the live card form through
  // elements.update(), so a colour mode change re-themes it without a remount
  // (the checkout form keeps its state).
  return (
    <StripeContext.Provider value={true}>
      <Elements key={clientSecret} options={options} stripe={stripePromise}>
        {children}
      </Elements>
    </StripeContext.Provider>
  )
}

export default StripeWrapper
