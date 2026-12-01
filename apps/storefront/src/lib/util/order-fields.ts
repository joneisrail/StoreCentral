/**
 * The fields the account area asks the Store API for.
 *
 * Every entry starts with `*` or `+`, so the lists stay additive: Medusa keeps
 * its default order fields (total, subtotal, currency_code, shipping_methods,
 * ...) and adds these. One plain entry (`fulfillments`) would turn the list
 * into an explicit one and drop those totals, which is why fulfillments are
 * requested as `*fulfillments`.
 *
 * `*fulfillments` is the only fulfillment field the Store API (Medusa 2.21)
 * allows on an order: its allow-list contains `fulfillments` but not
 * `fulfillments.labels`, and a field outside the allow-list is rejected with a
 * 400 that would break the whole order page. Labels (tracking number and URL)
 * therefore show up on `fulfillments[].labels` only where the backend exposes
 * them; the order page reads them defensively and falls back to a waiting text.
 */
export const ORDER_DETAIL_FIELDS =
  "*payment_collections.payments,*items,*items.metadata,*items.variant,*items.product,*fulfillments"

export const ORDER_LIST_FIELDS =
  "*items,+items.metadata,*items.variant,*items.product"
