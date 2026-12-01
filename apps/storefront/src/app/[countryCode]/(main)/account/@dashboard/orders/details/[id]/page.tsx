import { retrieveCustomer } from "@lib/data/customer"
import { requireCustomerAuth } from "@lib/data/require-customer"
import { retrieveOrder, retrieveOrderTracking } from "@lib/data/orders"
import SignedOutAccount from "@modules/account/templates/signed-out"
import OrderDetailsTemplate from "@modules/order/templates/order-details-template"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ id: string }>
}

// The order endpoint also serves guest confirmations, so the page itself makes
// sure the order belongs to the signed-in customer.
async function retrieveOwnOrder(id: string) {
  const [order, customer] = await Promise.all([
    retrieveOrder(id).catch(() => null),
    retrieveCustomer().catch(() => null),
  ])
  if (!order || !customer || order.customer_id !== customer.id) {
    return null
  }
  return order
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  if (!(await requireCustomerAuth())) {
    return { title: "Order" }
  }

  const params = await props.params
  const order = await retrieveOwnOrder(params.id)

  if (!order) {
    notFound()
  }

  return {
    title: `Order #${order.display_id}`,
    description: `View your order`,
  }
}

export default async function OrderDetailPage(props: Props) {
  if (!(await requireCustomerAuth())) {
    return <SignedOutAccount />
  }

  const params = await props.params
  const order = await retrieveOwnOrder(params.id)

  if (!order) {
    notFound()
  }

  const tracking = await retrieveOrderTracking(order.id)

  // The client template gets no fulfillment data, only the projected tracking.
  const { fulfillments: _fulfillments, ...orderWithoutFulfillments } = order

  return (
    <OrderDetailsTemplate
      order={orderWithoutFulfillments as typeof order}
      tracking={tracking}
    />
  )
}
