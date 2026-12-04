import { Text } from "@modules/common/components/ui"

import { isStripeLike, paymentInfoMap } from "@lib/constants"
import Divider from "@modules/common/components/divider"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type PaymentDetailsProps = {
  order: HttpTypes.StoreOrder
}

const PaymentDetails = ({ order }: PaymentDetailsProps) => {
  const payment = order.payment_collections?.[0].payments?.[0]

  return (
    <div>
      <h2 className="font-serif font-light text-2xl text-charcoal mt-8 mb-6">Payment</h2>
      <div>
        {payment && (
          <div className="flex flex-col small:flex-row items-start gap-x-1 gap-y-4 w-full">
            <div className="flex flex-col w-full small:w-1/3">
              <Text className="txt-medium-plus text-charcoal mb-1">
                Payment method
              </Text>
              <Text
                className="txt-medium text-warm-grey"
                data-testid="payment-method"
              >
                {paymentInfoMap[payment.provider_id].title}
              </Text>
            </div>
            <div className="flex flex-col w-full small:w-2/3">
              <Text className="txt-medium-plus text-charcoal mb-1">
                Payment details
              </Text>
              <div className="flex gap-2 txt-medium text-warm-grey items-center">
                <div className="flex items-center h-7 w-fit p-2 bg-line rounded-soft">
                  {paymentInfoMap[payment.provider_id].icon}
                </div>
                <Text data-testid="payment-amount">
                  {isStripeLike(payment.provider_id) && payment.data?.card_last4
                    ? `**** **** **** ${payment.data.card_last4}`
                    : `${convertToLocale({
                        amount: payment.amount,
                        currency_code: order.currency_code,
                      })} paid at ${new Date(
                        payment.created_at ?? ""
                      ).toLocaleString()}`}
                </Text>
              </div>
            </div>
          </div>
        )}
      </div>

      <Divider className="mt-8" />
    </div>
  )
}

export default PaymentDetails
