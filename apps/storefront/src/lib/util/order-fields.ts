/**
 * The fields the account area asks the Store API for. Every entry starts with
 * `*` or `+`, so the lists stay additive: Medusa keeps its default order fields
 * (total, subtotal, currency_code, shipping_methods, ...) and adds these.
 *
 * Fulfillments are deliberately not requested here: tracking comes from the
 * customer-only tracking route (see retrieveOrderTracking), so the order object
 * that reaches the browser, and the guest confirmation page, carries no
 * fulfillment data.
 */
export const ORDER_DETAIL_FIELDS =
  "+customer_id,*payment_collections.payments,*items,*items.metadata,*items.variant,*items.product"

export const ORDER_LIST_FIELDS =
  "*items,+items.metadata,*items.variant,*items.product"
