"use client"
import { RadioGroup } from "@headlessui/react"
import { isStripeLike, paymentInfoMap } from "@lib/constants"
import { startPaymentAction } from "@lib/data/checkout-actions"
import {
  CHECKOUT_ERROR_MESSAGES,
  mapCheckoutError,
} from "@lib/util/checkout-errors"
import { listSelectableProviders } from "@lib/util/payment-providers"
import { CheckCircleSolid, CreditCard } from "@medusajs/icons"
import ErrorMessage from "@modules/checkout/components/error-message"
import { StripePaymentContainer } from "@modules/checkout/components/payment-container"
import { stripePromise } from "@modules/checkout/components/payment-wrapper/stripe-config"
import {
  Button,
  Container,
  Text,
  clx,
} from "@modules/common/components/ui"
import { HttpTypes } from "@medusajs/types"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

const Payment = ({
  cart,
  availablePaymentMethods,
}: {
  cart: HttpTypes.StoreCart
  availablePaymentMethods: { id: string }[]
}) => {
  // Card payments through Stripe only, and only when the publishable key is
  // configured. The simulated system provider is never offered.
  const selectableProviders = stripePromise
    ? listSelectableProviders(availablePaymentMethods)
    : []
  const paymentsUnavailable = selectableProviders.length === 0

  const activeSession = cart.payment_collection?.payment_sessions?.find(
    (paymentSession) =>
      paymentSession.status === "pending" &&
      isStripeLike(paymentSession.provider_id)
  )

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [paymentComplete, setPaymentComplete] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(
    activeSession?.provider_id ?? ""
  )

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "payment"
  // Stripe's return status after an off-site authorization that did not
  // succeed (normalized and forwarded by /api/payment-return).
  const returnStatus = searchParams.get("redirect_status")
  const returnNotice =
    returnStatus === "failed"
      ? CHECKOUT_ERROR_MESSAGES.authentication_failed
      : returnStatus === "processing"
        ? CHECKOUT_ERROR_MESSAGES.payment_processing
        : null

  // Never throws: every failure becomes fixed text in the step.
  const startSession = async (providerId: string) => {
    try {
      const result = await startPaymentAction(providerId)
      if (!result.ok) {
        setError(result.error)
        return false
      }
      return true
    } catch (err) {
      setError(mapCheckoutError(err).message)
      return false
    }
  }

  const setPaymentMethod = async (method: string) => {
    if (!selectableProviders.some((provider) => provider.id === method)) {
      return
    }
    setError(null)
    setSelectedPaymentMethod(method)
    setIsLoading(true)
    try {
      await startSession(method)
    } finally {
      setIsLoading(false)
    }
  }

  // Dead branch: Medusa v2 carts have no gift_cards. Note that a cart whose
  // total is $0 or under Stripe's $0.50 minimum cannot be paid through Stripe
  // at all; there is no handling for that here.
  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards && ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])?.length > 0 && cart?.total === 0
  )

  const paymentReady =
    (activeSession && (cart?.shipping_methods?.length ?? 0) !== 0) || paidByGiftcard

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams)
      params.set(name, value)

      return params.toString()
    },
    [searchParams]
  )

  const handleEdit = () => {
    router.push(pathname + "?" + createQueryString("step", "payment"), {
      scroll: false,
    })
  }

  const handleSubmit = async () => {
    if (paymentsUnavailable && !paidByGiftcard) {
      return
    }
    setIsLoading(true)
    try {
      const shouldInputPaymentDetails =
        isStripeLike(selectedPaymentMethod) && !activeSession

      const checkActiveSession =
        activeSession?.provider_id === selectedPaymentMethod

      if (!checkActiveSession && selectedPaymentMethod) {
        const started = await startSession(selectedPaymentMethod)
        if (!started) {
          return
        }
      }

      if (!shouldInputPaymentDetails) {
        router.push(pathname + "?" + createQueryString("step", "review"), {
          scroll: false,
        })
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Clears stale errors when the step opens or closes, but keeps the return
  // notice (failed or processing) while the step is open.
  useEffect(() => {
    setError(isOpen ? returnNotice : null)
  }, [isOpen, returnNotice])

  return (
    <div className="bg-paper border border-line rounded-soft p-6">
      <div className="flex flex-row items-center justify-between mb-6">
        <h2
          className={clx(
            "flex flex-row font-serif text-2xl font-light gap-x-3 items-center text-charcoal",
            {
              "opacity-50 pointer-events-none select-none":
                !isOpen && !paymentReady,
            }
          )}
        >
          {!isOpen && paymentReady ? (
            <CheckCircleSolid aria-hidden="true" className="text-gold-deep" />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line-strong font-sans text-sm text-warm-grey"
            >
              3
            </span>
          )}
          Payment
        </h2>
        {!isOpen && paymentReady && (
          <Text>
            <button
              onClick={handleEdit}
              className="inline-flex items-center min-h-[44px] text-gold-deep hover:text-charcoal underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2"
              data-testid="edit-payment-button"
            >
              Edit
            </button>
          </Text>
        )}
      </div>
      <div>
        <div className={isOpen ? "block" : "hidden"}>
          {!paidByGiftcard && paymentsUnavailable && (
            <Text
              className="txt-medium text-warm-grey"
              data-testid="payment-unavailable"
            >
              {CHECKOUT_ERROR_MESSAGES.payment_unavailable}
            </Text>
          )}

          {!paidByGiftcard && !paymentsUnavailable && (
            <RadioGroup
              value={selectedPaymentMethod}
              onChange={(value: string) => setPaymentMethod(value)}
            >
              {selectableProviders.map((paymentMethod) => (
                <div key={paymentMethod.id}>
                  <StripePaymentContainer
                    paymentProviderId={paymentMethod.id}
                    selectedPaymentOptionId={selectedPaymentMethod}
                    paymentInfoMap={paymentInfoMap}
                    setError={setError}
                    setPaymentComplete={setPaymentComplete}
                  />
                </div>
              ))}
            </RadioGroup>
          )}

          {paidByGiftcard && (
            <div className="flex flex-col w-full small:w-1/3">
              <Text className="txt-medium-plus text-charcoal mb-1">
                Payment method
              </Text>
              <Text
                className="txt-medium text-warm-grey"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          )}

          <ErrorMessage
            error={error}
            data-testid="payment-method-error-message"
          />

          {(paidByGiftcard || !paymentsUnavailable) && (
            <Button
              size="large"
              className="mt-6"
              onClick={handleSubmit}
              isLoading={isLoading}
              disabled={
                (isStripeLike(selectedPaymentMethod) && !paymentComplete) ||
                (!selectedPaymentMethod && !paidByGiftcard)
              }
              data-testid="submit-payment-button"
            >
              {!activeSession && isStripeLike(selectedPaymentMethod)
                ? "Enter payment details"
                : "Continue to review"}
            </Button>
          )}
        </div>

        <div className={isOpen ? "hidden" : "block border-t border-line pt-4"}>
          {cart && paymentReady && activeSession ? (
            <div className="flex flex-col small:flex-row items-start gap-y-4 small:gap-x-1 w-full">
              <div className="flex flex-col w-full small:w-1/3">
                <Text className="txt-medium-plus text-charcoal mb-1">
                  Payment method
                </Text>
                <Text
                  className="txt-medium text-warm-grey"
                  data-testid="payment-method-summary"
                >
                  {paymentInfoMap[activeSession?.provider_id]?.title ||
                    activeSession?.provider_id}
                </Text>
              </div>
              <div className="flex flex-col w-full small:w-1/3">
                <Text className="txt-medium-plus text-charcoal mb-1">
                  Payment details
                </Text>
                <div
                  className="flex gap-2 txt-medium text-warm-grey items-center"
                  data-testid="payment-details-summary"
                >
                  <Container className="flex items-center h-7 w-fit p-2 bg-ivory">
                    {paymentInfoMap[selectedPaymentMethod]?.icon || (
                      <CreditCard />
                    )}
                  </Container>
                  <Text>Another step will appear</Text>
                </div>
              </div>
            </div>
          ) : paidByGiftcard ? (
            <div className="flex flex-col w-full small:w-1/3">
              <Text className="txt-medium-plus text-charcoal mb-1">
                Payment method
              </Text>
              <Text
                className="txt-medium text-warm-grey"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export default Payment
