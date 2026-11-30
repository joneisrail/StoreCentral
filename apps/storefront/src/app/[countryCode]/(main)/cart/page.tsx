import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { cartNoticeFor } from "@lib/util/cart-notice"
import CartTemplate from "@modules/cart/templates"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Cart",
  description: "View your cart",
}

export default async function Cart({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  // Only a known code maps to fixed text; the query value is never shown.
  const { error } = await searchParams
  const notice = cartNoticeFor(error)

  const cart = await retrieveCart().catch((error) => {
    console.error(error)
    return notFound()
  })

  const customer = await retrieveCustomer()

  return <CartTemplate cart={cart} customer={customer} notice={notice} />
}
