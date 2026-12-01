import { requireCustomerAuth } from "@lib/data/require-customer"
import { retrieveOrder, retrieveOrderTracking } from "@lib/data/orders"
import SignedOutAccount from "@modules/account/templates/signed-out"
import OrderDetailsTemplate from "@modules/order/templates/order-details-template"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  if (!(await requireCustomerAuth())) {
    return { title: "Order" }
  }

  const params = await props.params
  const order = await retrieveOrder(params.id).catch(() => null)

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
  const order = await retrieveOrder(params.id).catch(() => null)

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
