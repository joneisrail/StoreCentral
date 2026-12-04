"use client"

import { useRef, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { addLineAction } from "@lib/data/checkout-actions"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { Button } from "@modules/common/components/ui"
import { useToast } from "@modules/common/components/toast"

type BuyNowButtonProps = {
  variantId: string | undefined
  quantity: number
  disabled: boolean
  onPendingChange?: (pending: boolean) => void
}

const BuyNowButton = ({
  variantId,
  quantity,
  disabled,
  onPendingChange,
}: BuyNowButtonProps) => {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)

  const countryCode = String(params?.countryCode ?? "")

  const onClick = async () => {
    if (!variantId || inFlight.current) {
      return
    }
    inFlight.current = true
    setPending(true)
    onPendingChange?.(true)
    try {
      const result = await addLineAction({ variantId, quantity, countryCode })
      if (result.ok) {
        router.push(`/${countryCode}/checkout`)
      } else {
        toast({
          title: "Couldn't add to cart",
          description: result.error,
          tone: "error",
        })
      }
    } catch {
      toast({
        title: "Couldn't add to cart",
        description: CHECKOUT_ERROR_MESSAGES.unknown,
        tone: "error",
      })
    } finally {
      inFlight.current = false
      setPending(false)
      onPendingChange?.(false)
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      className="h-11 w-full !rounded-soft"
      disabled={disabled || !variantId}
      isLoading={pending}
      onClick={onClick}
      data-testid="buy-now-button"
    >
      Buy now
    </Button>
  )
}

export default BuyNowButton
