import ChevronDown from "@modules/common/icons/chevron-down"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type OverviewProps = {
  customer: HttpTypes.StoreCustomer | null
  orders: HttpTypes.StoreOrder[] | null
}

const SECTION_H2 = "font-serif font-light text-xl text-charcoal"
const STAT = "font-serif font-light text-4xl leading-none text-charcoal"
const STAT_LABEL = "uppercase text-small-regular text-warm-grey"

const Overview = ({ customer, orders }: OverviewProps) => {
  return (
    <div data-testid="overview-page-wrapper">
      <div className="flex flex-wrap justify-between items-end gap-x-4 gap-y-2 mb-6">
        <h1 className="font-serif font-light text-3xl text-charcoal break-words min-w-0">
          <span data-testid="welcome-message" data-value={customer?.first_name}>
            Hello {customer?.first_name}
          </span>
        </h1>
        <p className="text-small-regular text-warm-grey break-words min-w-0">
          Signed in as:{" "}
          <span
            className="text-charcoal break-words"
            data-testid="customer-email"
            data-value={customer?.email}
          >
            {customer?.email}
          </span>
        </p>
      </div>
      <div className="flex flex-col gap-y-8 py-8 border-t border-line">
        <div className="flex flex-wrap items-start gap-x-16 gap-y-6">
          <section className="flex flex-col gap-y-3">
            <h2 className={SECTION_H2}>Profile</h2>
            <div className="flex items-end gap-x-2">
              <span
                className={STAT}
                data-testid="customer-profile-completion"
                data-value={getProfileCompletion(customer)}
              >
                {getProfileCompletion(customer)}%
              </span>
              <span className={STAT_LABEL}>Completed</span>
            </div>
          </section>

          <section className="flex flex-col gap-y-3">
            <h2 className={SECTION_H2}>Addresses</h2>
            <div className="flex items-end gap-x-2">
              <span
                className={STAT}
                data-testid="addresses-count"
                data-value={customer?.addresses?.length || 0}
              >
                {customer?.addresses?.length || 0}
              </span>
              <span className={STAT_LABEL}>Saved</span>
            </div>
          </section>
        </div>

        <section className="flex flex-col gap-y-4 border-t border-line pt-8">
          <h2 className={SECTION_H2}>Recent orders</h2>
          <ul
            className="flex flex-col border-t border-line"
            data-testid="orders-wrapper"
          >
            {orders && orders.length > 0 ? (
              orders.slice(0, 5).map((order) => {
                return (
                  <li
                    key={order.id}
                    className="border-b border-line"
                    data-testid="order-wrapper"
                    data-value={order.id}
                  >
                    <LocalizedClientLink
                      href={`/account/orders/details/${order.id}`}
                      className="flex min-h-[44px] items-center justify-between gap-x-2 py-4 text-charcoal hover:text-gold-deep"
                    >
                      <div className="grid grid-cols-3 grid-rows-2 text-small-regular gap-x-4 flex-1 min-w-0 break-words">
                        <span className="text-warm-grey">Date placed</span>
                        <span className="text-warm-grey">Order number</span>
                        <span className="text-warm-grey">Total amount</span>
                        <span data-testid="order-created-date">
                          {new Date(order.created_at).toDateString()}
                        </span>
                        <span
                          data-testid="order-id"
                          data-value={order.display_id}
                        >
                          #{order.display_id}
                        </span>
                        <span data-testid="order-amount">
                          {convertToLocale({
                            amount: order.total,
                            currency_code: order.currency_code,
                          })}
                        </span>
                      </div>
                      <span
                        className="flex items-center justify-center min-h-[44px] min-w-[44px]"
                        data-testid="open-order-button"
                      >
                        <span className="sr-only">
                          Go to order #{order.display_id}
                        </span>
                        <ChevronDown className="-rotate-90" />
                      </span>
                    </LocalizedClientLink>
                  </li>
                )
              })
            ) : (
              <li
                className="py-4 text-base-regular text-warm-grey"
                data-testid="no-orders-message"
              >
                No recent orders
              </li>
            )}
          </ul>
        </section>
      </div>
    </div>
  )
}

const getProfileCompletion = (customer: HttpTypes.StoreCustomer | null) => {
  let count = 0

  if (!customer) {
    return 0
  }

  if (customer.email) {
    count++
  }

  if (customer.first_name && customer.last_name) {
    count++
  }

  if (customer.phone) {
    count++
  }

  const billingAddress = customer.addresses?.find(
    (addr) => addr.is_default_billing
  )

  if (billingAddress) {
    count++
  }

  return (count / 4) * 100
}

export default Overview
