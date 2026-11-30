import { sdk } from "@lib/config"
import { placeOrderAction } from "@lib/data/checkout-actions"
import { getAuthHeaders, setCartId } from "@lib/data/cookies"
import { decideReturn, paymentStepPath } from "@lib/util/payment-return"
import { HttpTypes } from "@medusajs/types"
import { unstable_rethrow } from "next/navigation"
import { NextRequest, NextResponse } from "next/server"

export async function GET(req: NextRequest) {
  const { origin, searchParams } = req.nextUrl

  const cartId = searchParams.get("cart_id")
  const paymentIntent = searchParams.get("payment_intent")
  const paymentIntentClientSecret = searchParams.get(
    "payment_intent_client_secret"
  )
  const redirectStatus = searchParams.get("redirect_status")

  const rejected = () =>
    NextResponse.redirect(`${origin}/cart?error=payment_failed`)

  if (!cartId || !paymentIntent || !paymentIntentClientSecret) {
    return rejected()
  }

  const cart = await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${cartId}`, {
      method: "GET",
      query: { fields: "payment_collection.payment_sessions.data" },
      headers: { ...(await getAuthHeaders()) },
      cache: "no-store",
    })
    .then(({ cart }) => cart)
    .catch(() => null)

  const paymentSession = cart?.payment_collection?.payment_sessions?.find(
    (session) => session.data?.id === paymentIntent
  )

  if (
    !paymentSession ||
    paymentSession.data?.client_secret !== paymentIntentClientSecret
  ) {
    return rejected()
  }

  await setCartId(cartId)

  const decision = decideReturn(redirectStatus)

  // Not paid (yet): back to the payment step. On `failed` Stripe puts the
  // PaymentIntent back into `requires_payment_method`, so the Payment Element
  // can mount against it again; on `processing` the webhook completes the
  // cart once the money arrives. Only the normalized status is forwarded.
  if (decision !== "complete") {
    return NextResponse.redirect(`${origin}${paymentStepPath(decision)}`)
  }

  // The cookie now holds the verified cart. placeOrderAction redirects to the
  // confirmation on an order, including one the webhook already placed (it
  // retries an already-completed cart once).
  try {
    await placeOrderAction(cartId)
  } catch (error) {
    unstable_rethrow(error)
  }

  // Only reached when the cart did not convert into an order.
  return NextResponse.redirect(`${origin}/cart?error=order_failed`)
}
